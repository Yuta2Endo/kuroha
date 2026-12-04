import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type {
  CommunitySettings,
  DiscussionForum,
  DiscussionPost,
  DiscussionThread,
  ModerationQueue,
  ModerationReport,
} from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';
import { RequestContextService } from '../database/request-context.service';
import { FeatureFlagsService } from '../features/feature-flags.service';
import { MarkdownService } from '../content/markdown.service';
import { AuditService } from '../tenancy/audit.service';
import { WikiAccessService } from '../tenancy/wiki-access.service';
import { isUniqueViolation } from '../tenancy/wikis.service';
import type {
  CreatePostDto,
  CreateReportDto,
  CreateThreadDto,
  ModerationActionDto,
} from './community.dto';
import { NotificationService } from './notification.service';

type WikiCommunityRow = {
  id: string;
  slug: string;
  status: string;
  visibility: 'public' | 'unlisted' | 'private';
  discussions_enabled: boolean;
  reports_enabled: boolean;
};

type ThreadRow = {
  id: string;
  page_id: string | null;
  title: string;
  body_html: string;
  author_name: string;
  status: DiscussionThread['status'];
  pinned: boolean;
  created_at: Date;
  last_activity_at: Date;
  post_count: string;
};

type PostRow = {
  id: string;
  thread_id: string;
  author_name: string;
  body_html: string;
  status: DiscussionPost['status'];
  created_at: Date;
};

type ReportRow = {
  id: string;
  target_type: 'thread' | 'post' | 'page';
  target_id: string;
  reporter_name: string;
  reason_code: ModerationReport['reasonCode'];
  reason_text: string;
  status: ModerationReport['status'];
  created_at: Date;
  resolved_at: Date | null;
};

@Injectable()
export class CommunityService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(RequestContextService) private readonly requestContext: RequestContextService,
    @Inject(MarkdownService) private readonly markdown: MarkdownService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(WikiAccessService) private readonly access: WikiAccessService,
    @Inject(NotificationService) private readonly notifications: NotificationService,
    @Inject(FeatureFlagsService) private readonly flags: FeatureFlagsService,
  ) {}

  async getSettings(wikiId: string): Promise<CommunitySettings> {
    await this.database.query(
      `insert into wiki_community_settings (wiki_id) values ($1)
       on conflict (wiki_id) do nothing`,
      [wikiId],
    );
    const result = await this.database.query<{
      discussions_enabled: boolean;
      reports_enabled: boolean;
    }>(
      `select discussions_enabled, reports_enabled
         from wiki_community_settings where wiki_id = $1`,
      [wikiId],
    );
    return {
      discussionsEnabled: result.rows[0]?.discussions_enabled ?? true,
      reportsEnabled: result.rows[0]?.reports_enabled ?? true,
    };
  }

  async updateSettings(
    wikiId: string,
    userId: string,
    input: { discussionsEnabled?: boolean; reportsEnabled?: boolean },
  ): Promise<CommunitySettings> {
    const current = await this.getSettings(wikiId);
    const next = {
      discussionsEnabled: input.discussionsEnabled ?? current.discussionsEnabled,
      reportsEnabled: input.reportsEnabled ?? current.reportsEnabled,
    };
    await this.database.query(
      `update wiki_community_settings
          set discussions_enabled = $2, reports_enabled = $3
        where wiki_id = $1`,
      [wikiId, next.discussionsEnabled, next.reportsEnabled],
    );
    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'community.settings_updated',
      targetType: 'wiki',
      targetId: wikiId,
      metadataRedacted: next,
    });
    return next;
  }

  async publicForum(wikiSlug: string, pageSlug?: string): Promise<DiscussionForum> {
    const wiki = await this.findPublicWiki(wikiSlug);
    if (!wiki) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }
    if (!(await this.flags.isEnabled('community.talk_pages', wiki.id, true))) {
      throw new NotFoundException({
        code: 'DISCUSSIONS_UNAVAILABLE',
        message: 'Discussions are unavailable.',
      });
    }

    let pageId: string | null = null;
    if (pageSlug) {
      const page = await this.database.query<{ id: string }>(
        `select p.id
           from pages p
          where p.wiki_id = $1 and p.slug = $2 and p.status = 'published'
            and p.published_revision_id is not null and p.deleted_at is null`,
        [wiki.id, pageSlug],
      );
      pageId = page.rows[0]?.id ?? null;
      if (!pageId) {
        throw new NotFoundException({ code: 'PAGE_NOT_FOUND', message: 'Page not found.' });
      }
    }

    const settings = {
      discussionsEnabled: wiki.discussions_enabled,
      reportsEnabled: wiki.reports_enabled,
    };
    if (!settings.discussionsEnabled) {
      return { settings, threads: [] };
    }

    const threads = await this.database.query<ThreadRow>(
      `select t.id, t.page_id, t.title, t.body_html, u.name as author_name, t.status,
              t.pinned, t.created_at, t.last_activity_at,
              (select count(*)::text from discussion_posts p
                where p.thread_id = t.id and p.status = 'visible') as post_count
         from discussion_threads t
         join "user" u on u.id = t.created_by
        where t.wiki_id = $1
          and ($2::uuid is null or t.page_id = $2)
          and t.status in ('visible', 'locked')
        order by t.pinned desc, t.last_activity_at desc
        limit 30`,
      [wiki.id, pageId],
    );

    if (threads.rows.length === 0) {
      return { settings, threads: [] };
    }
    const ids = threads.rows.map((thread) => thread.id);
    const posts = await this.database.query<PostRow>(
      `select p.id, p.thread_id, u.name as author_name, p.body_html, p.status, p.created_at
         from discussion_posts p
         join "user" u on u.id = p.author_id
        where p.thread_id = any($1::uuid[]) and p.status = 'visible'
        order by p.created_at asc
        limit 300`,
      [ids],
    );
    const postsByThread = new Map<string, DiscussionPost[]>();
    for (const post of posts.rows) {
      const list = postsByThread.get(post.thread_id) ?? [];
      list.push(this.mapPost(post));
      postsByThread.set(post.thread_id, list);
    }

    return {
      settings,
      threads: threads.rows.map((thread) => ({
        id: thread.id,
        pageId: thread.page_id,
        title: thread.title,
        bodyHtml: thread.body_html,
        authorName: thread.author_name,
        status: thread.status,
        pinned: thread.pinned,
        postCount: Number(thread.post_count),
        createdAt: thread.created_at.toISOString(),
        lastActivityAt: thread.last_activity_at.toISOString(),
        posts: postsByThread.get(thread.id) ?? [],
      })),
    };
  }

  async createThread(wikiId: string, userId: string, input: CreateThreadDto) {
    const wiki = await this.database.query<{
      slug: string;
      status: string;
      discussions_enabled: boolean;
    }>(
      `select w.slug, w.status, coalesce(s.discussions_enabled, true) as discussions_enabled
         from wikis w
         left join wiki_community_settings s on s.wiki_id = w.id
        where w.id = $1`,
      [wikiId],
    );
    const row = wiki.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }
    if (row.status !== 'active') {
      throw new ConflictException({
        code: 'WIKI_NOT_ACTIVE',
        message: 'Discussions require an active Wiki.',
      });
    }
    if (!row.discussions_enabled) {
      throw new ConflictException({
        code: 'DISCUSSIONS_DISABLED',
        message: 'Discussions are disabled for this Wiki.',
      });
    }
    if (!(await this.flags.isEnabled('community.talk_pages', wikiId, true))) {
      throw new ConflictException({
        code: 'DISCUSSIONS_DISABLED',
        message: 'Discussions are disabled for this Wiki.',
      });
    }
    if (input.pageId) {
      const page = await this.database.query(
        `select 1 from pages
          where id = $1 and wiki_id = $2 and status = 'published'
            and published_revision_id is not null and deleted_at is null`,
        [input.pageId, wikiId],
      );
      if (page.rowCount === 0) {
        throw new NotFoundException({ code: 'PAGE_NOT_FOUND', message: 'Page not found.' });
      }
    }

    const rendered = this.markdown.render(input.body);
    await this.enforceRateLimit('thread', userId, 5, 3600);
    const result = await this.database.query<{ id: string }>(
      `insert into discussion_threads
         (wiki_id, page_id, created_by, title, body_source, body_html)
       values ($1, $2, $3, $4, $5, $6)
       returning id`,
      [wikiId, input.pageId ?? null, userId, input.title.trim(), input.body, rendered.html],
    );
    const threadId = result.rows[0]?.id;
    if (!threadId) {
      throw new Error('Discussion thread insert returned no row.');
    }
    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'discussion.thread_created',
      targetType: 'thread',
      targetId: threadId,
    });
    return { id: threadId };
  }

  async createPost(wikiId: string, threadId: string, userId: string, input: CreatePostDto) {
    const thread = await this.database.query<{
      id: string;
      wiki_id: string;
      created_by: string;
      status: string;
      title: string;
      page_slug: string | null;
      wiki_slug: string;
      discussions_enabled: boolean;
    }>(
      `select t.id, t.wiki_id, t.created_by, t.status, t.title, p.slug as page_slug, w.slug as wiki_slug,
              coalesce(s.discussions_enabled, true) as discussions_enabled
         from discussion_threads t
         join wikis w on w.id = t.wiki_id
         left join pages p on p.id = t.page_id and p.wiki_id = t.wiki_id
         left join wiki_community_settings s on s.wiki_id = t.wiki_id
        where t.id = $1 and t.wiki_id = $2`,
      [threadId, wikiId],
    );
    const row = thread.rows[0];
    if (!row || row.status === 'hidden' || row.status === 'deleted') {
      throw new NotFoundException({ code: 'THREAD_NOT_FOUND', message: 'Thread not found.' });
    }
    if (!row.discussions_enabled) {
      throw new ConflictException({
        code: 'DISCUSSIONS_DISABLED',
        message: 'Discussions are disabled for this Wiki.',
      });
    }
    if (!(await this.flags.isEnabled('community.talk_pages', row.wiki_id, true))) {
      throw new ConflictException({
        code: 'DISCUSSIONS_DISABLED',
        message: 'Discussions are disabled for this Wiki.',
      });
    }
    if (row.status === 'locked') {
      throw new ConflictException({
        code: 'THREAD_LOCKED',
        message: 'This thread is locked.',
      });
    }

    const rendered = this.markdown.render(input.body);
    await this.enforceRateLimit('post', userId, 30, 600);
    const result = await this.database.query<{ id: string }>(
      `insert into discussion_posts (wiki_id, thread_id, author_id, body_source, body_html)
       values ($1, $2, $3, $4, $5)
       returning id`,
      [wikiId, threadId, userId, input.body, rendered.html],
    );
    await this.database.query(
      `update discussion_threads set last_activity_at = now() where id = $1`,
      [threadId],
    );
    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'discussion.post_created',
      targetType: 'thread',
      targetId: threadId,
    });

    if (row.created_by !== userId) {
      await this.notifications.notify({
        recipientUserId: row.created_by,
        wikiId,
        type: 'discussion.reply',
        title: 'New reply in your discussion',
        message: `Someone replied in "${row.title}".`,
        href: row.page_slug ? `/w/${row.wiki_slug}/talk/${row.page_slug}` : `/w/${row.wiki_slug}`,
      });
    }

    return { id: result.rows[0]?.id };
  }

  async createReport(userId: string, input: CreateReportDto) {
    const wiki = await this.database.query<WikiCommunityRow>(
      `select w.id, w.slug, w.status, w.visibility,
              coalesce(s.discussions_enabled, true) as discussions_enabled,
              coalesce(s.reports_enabled, true) as reports_enabled
         from wikis w
         left join wiki_community_settings s on s.wiki_id = w.id
        where w.id = $1`,
      [input.wikiId],
    );
    const row = wiki.rows[0];
    if (!row || row.status !== 'active') {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }
    if (row.visibility === 'private') {
      const access = await this.access.resolve(row.id, userId);
      if (!access) {
        throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
      }
    }
    if (!row.reports_enabled) {
      throw new ConflictException({
        code: 'REPORTS_DISABLED',
        message: 'Reporting is disabled for this Wiki.',
      });
    }
    // The report body names a Wiki, while the route has no Wiki path parameter.
    // Once the Wiki and access are validated, scope the remaining reads and
    // writes to that tenant so RLS permits the target lookup and report insert.
    return this.requestContext.run({ userId, wikiId: row.id }, async () => {
      await this.enforceRateLimit('report', userId, 20, 3600);

      const target = await this.reportTarget(row.id, input.targetType, input.targetId);
      if (!target) {
        throw new NotFoundException({
          code: 'REPORT_TARGET_NOT_FOUND',
          message: 'Target not found.',
        });
      }
      if (target.authorId === userId) {
        throw new BadRequestException({
          code: 'REPORT_OWN_CONTENT',
          message: 'You cannot report your own content.',
        });
      }

      let reportId: string;
      try {
        const inserted = await this.database.query<{ id: string }>(
          `insert into content_reports
           (wiki_id, reporter_id, target_type, target_id, reason_code, reason_text)
         values ($1, $2, $3, $4, $5, $6)
         returning id`,
          [
            row.id,
            userId,
            input.targetType,
            input.targetId,
            input.reasonCode,
            input.reasonText?.trim() ?? '',
          ],
        );
        reportId = inserted.rows[0]?.id ?? '';
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new ConflictException({
            code: 'REPORT_ALREADY_OPEN',
            message: 'You already have an open report for this content.',
          });
        }
        throw error;
      }

      await this.audit.record({
        actorUserId: userId,
        wikiId: row.id,
        action: 'report.created',
        targetType: input.targetType,
        targetId: input.targetId,
        metadataRedacted: { reasonCode: input.reasonCode },
      });

      const moderators = await this.database.query<{ user_id: string }>(
        `select w.owner_user_id as user_id
         from wikis w where w.id = $1
       union
       select ra.user_id
         from wiki_role_assignments ra
         join wiki_memberships m on m.wiki_id = ra.wiki_id and m.user_id = ra.user_id
        where ra.wiki_id = $1 and ra.role in ('owner', 'admin', 'moderator')
          and m.status = 'active'`,
        [row.id],
      );
      for (const moderator of moderators.rows) {
        await this.notifications.notify({
          recipientUserId: moderator.user_id,
          wikiId: row.id,
          type: 'report.created',
          title: 'New content report',
          message: `A ${input.targetType} was reported for ${input.reasonCode}.`,
          href: `/w/${row.slug}/moderation`,
        });
      }

      return { id: reportId, status: 'open' as const };
    });
  }

  async getQueue(wikiId: string, status?: string): Promise<ModerationQueue> {
    const allowed = ['open', 'escalated', 'resolved', 'dismissed'];
    const filter = status && allowed.includes(status) ? status : undefined;
    const result = await this.database.query<ReportRow>(
      `select r.id, r.target_type, r.target_id, u.name as reporter_name,
              r.reason_code, r.reason_text, r.status, r.created_at, r.resolved_at
         from content_reports r
         join "user" u on u.id = r.reporter_id
        where r.wiki_id = $1 and ($2::text is null or r.status = $2)
        order by case when r.status = 'escalated' then 0 else 1 end,
                 r.created_at asc
        limit 100`,
      [wikiId, filter ?? null],
    );

    const counts = await this.database.query<{ open: string; escalated: string }>(
      `select
         count(*) filter (where status = 'open')::text as open,
         count(*) filter (where status = 'escalated')::text as escalated
       from content_reports where wiki_id = $1`,
      [wikiId],
    );

    const reports: ModerationReport[] = [];
    for (const report of result.rows) {
      const target = await this.reportTarget(wikiId, report.target_type, report.target_id);
      reports.push({
        id: report.id,
        targetType: report.target_type,
        targetId: report.target_id,
        targetPreview: target?.preview ?? 'Content unavailable',
        reporterName: report.reporter_name,
        reasonCode: report.reason_code,
        reasonText: report.reason_text,
        status: report.status,
        createdAt: report.created_at.toISOString(),
        resolvedAt: report.resolved_at ? report.resolved_at.toISOString() : null,
      });
    }

    return {
      reports,
      openCount: Number(counts.rows[0]?.open ?? 0),
      escalatedCount: Number(counts.rows[0]?.escalated ?? 0),
    };
  }

  async applyModerationAction(
    wikiId: string,
    reportId: string,
    userId: string,
    input: ModerationActionDto,
  ) {
    const report = await this.database.query<ReportRow>(
      `select r.id, r.target_type, r.target_id, u.name as reporter_name,
              r.reason_code, r.reason_text, r.status, r.created_at, r.resolved_at
         from content_reports r
         join "user" u on u.id = r.reporter_id
        where r.id = $1 and r.wiki_id = $2`,
      [reportId, wikiId],
    );
    const row = report.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'REPORT_NOT_FOUND', message: 'Report not found.' });
    }

    const contentActions = [
      'hide_thread',
      'restore_thread',
      'lock_thread',
      'unlock_thread',
      'hide_post',
      'restore_post',
    ];
    let notifyAuthor: { recipientUserId: string; title: string; message: string } | null = null;
    let pageSlug: string | null = null;
    const wiki = await this.database.query<{ slug: string }>(
      `select slug from wikis where id = $1`,
      [wikiId],
    );
    const wikiSlug = wiki.rows[0]?.slug ?? '';

    if (contentActions.includes(input.action)) {
      if (input.action === 'hide_post' || input.action === 'restore_post') {
        if (row.target_type !== 'post') {
          throw new BadRequestException({
            code: 'REPORT_TARGET_MISMATCH',
            message: 'This action requires a reported post.',
          });
        }
        const post = await this.database.query<{
          author_id: string;
          page_slug: string | null;
        }>(
          `select p.author_id, pg.slug as page_slug
             from discussion_posts p
             join discussion_threads t on t.id = p.thread_id
             left join pages pg on pg.id = t.page_id and pg.wiki_id = t.wiki_id
            where p.id = $1 and p.wiki_id = $2`,
          [row.target_id, wikiId],
        );
        const postRow = post.rows[0];
        if (!postRow) {
          throw new NotFoundException({ code: 'POST_NOT_FOUND', message: 'Post not found.' });
        }
        pageSlug = postRow.page_slug;
        await this.database.query(
          `update discussion_posts set status = $2 where id = $1 and wiki_id = $3`,
          [row.target_id, input.action === 'hide_post' ? 'hidden' : 'visible', wikiId],
        );
        notifyAuthor = {
          recipientUserId: postRow.author_id,
          title: input.action === 'hide_post' ? 'Your post was hidden' : 'Your post was restored',
          message:
            input.action === 'hide_post'
              ? 'A moderator hid your discussion post after review.'
              : 'A moderator restored your discussion post.',
        };
      } else {
        if (row.target_type !== 'thread') {
          throw new BadRequestException({
            code: 'REPORT_TARGET_MISMATCH',
            message: 'This action requires a reported thread.',
          });
        }
        const thread = await this.database.query<{
          created_by: string;
          page_slug: string | null;
        }>(
          `select t.created_by, pg.slug as page_slug
             from discussion_threads t
             left join pages pg on pg.id = t.page_id and pg.wiki_id = t.wiki_id
            where t.id = $1 and t.wiki_id = $2`,
          [row.target_id, wikiId],
        );
        const threadRow = thread.rows[0];
        if (!threadRow) {
          throw new NotFoundException({ code: 'THREAD_NOT_FOUND', message: 'Thread not found.' });
        }
        pageSlug = threadRow.page_slug;
        const nextStatus =
          input.action === 'hide_thread'
            ? 'hidden'
            : input.action === 'lock_thread'
              ? 'locked'
              : 'visible';
        await this.database.query(
          `update discussion_threads set status = $2 where id = $1 and wiki_id = $3`,
          [row.target_id, nextStatus, wikiId],
        );
        if (input.action !== 'lock_thread') {
          notifyAuthor = {
            recipientUserId: threadRow.created_by,
            title:
              input.action === 'hide_thread'
                ? 'Your thread was hidden'
                : 'Your thread was restored',
            message:
              input.action === 'hide_thread'
                ? 'A moderator hid your discussion thread after review.'
                : 'A moderator restored your discussion thread.',
          };
        }
      }
    }

    await this.database.withTransaction(async (client) => {
      await client.query(
        `insert into moderation_actions
           (wiki_id, actor_id, report_id, target_type, target_id, action, reason_code, reason_text)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          wikiId,
          userId,
          reportId,
          contentActions.includes(input.action) ? row.target_type : 'report',
          contentActions.includes(input.action) ? row.target_id : reportId,
          input.action,
          input.reasonCode,
          input.reasonText?.trim() ?? '',
        ],
      );

      if (['resolve_report', 'dismiss_report', 'escalate_report'].includes(input.action)) {
        const status =
          input.action === 'resolve_report'
            ? 'resolved'
            : input.action === 'dismiss_report'
              ? 'dismissed'
              : 'escalated';
        await client.query(
          `update content_reports
              set status = $2, resolved_by = $3, resolved_at = case when $2 in ('resolved', 'dismissed') then now() else resolved_at end
            where id = $1 and wiki_id = $4`,
          [reportId, status, userId, wikiId],
        );
      }

      await this.audit.record(
        {
          actorUserId: userId,
          wikiId,
          action: 'moderation.action',
          targetType: row.target_type,
          targetId: row.target_id,
          reason: input.reasonText?.trim() || input.reasonCode,
          metadataRedacted: { moderationAction: input.action, reportId },
        },
        client,
      );
    });

    if (notifyAuthor) {
      await this.notifications.notify({
        recipientUserId: notifyAuthor.recipientUserId,
        wikiId,
        type: 'moderation.action',
        title: notifyAuthor.title,
        message: notifyAuthor.message,
        href: pageSlug ? `/w/${wikiSlug}/talk/${pageSlug}` : `/w/${wikiSlug}/moderation`,
      });
    }

    return { status: 'ok' as const };
  }

  private async findPublicWiki(slug: string): Promise<WikiCommunityRow | null> {
    const result = await this.database.query<WikiCommunityRow>(
      `select w.id, w.slug, w.status, w.visibility,
              coalesce(s.discussions_enabled, true) as discussions_enabled,
              coalesce(s.reports_enabled, true) as reports_enabled
         from wikis w
         left join wiki_community_settings s on s.wiki_id = w.id
        where w.slug = $1 and w.status = 'active' and w.visibility in ('public', 'unlisted')`,
      [slug],
    );
    return result.rows[0] ?? null;
  }

  private async reportTarget(
    wikiId: string,
    targetType: 'thread' | 'post' | 'page',
    targetId: string,
  ): Promise<{ authorId: string; preview: string } | null> {
    if (targetType === 'thread') {
      const result = await this.database.query<{ author_id: string; title: string }>(
        `select created_by as author_id, title from discussion_threads
          where id = $1 and wiki_id = $2 and status in ('visible', 'hidden', 'locked')`,
        [targetId, wikiId],
      );
      const row = result.rows[0];
      return row ? { authorId: row.author_id, preview: row.title } : null;
    }
    if (targetType === 'post') {
      const result = await this.database.query<{ author_id: string; body_source: string }>(
        `select author_id, body_source from discussion_posts
          where id = $1 and wiki_id = $2 and status in ('visible', 'hidden')`,
        [targetId, wikiId],
      );
      const row = result.rows[0];
      return row
        ? { authorId: row.author_id, preview: row.body_source.replace(/\s+/g, ' ').slice(0, 160) }
        : null;
    }
    const result = await this.database.query<{ author_id: string; title: string }>(
      `select created_by as author_id, title from pages
        where id = $1 and wiki_id = $2 and deleted_at is null`,
      [targetId, wikiId],
    );
    const row = result.rows[0];
    return row ? { authorId: row.author_id, preview: row.title } : null;
  }

  private async enforceRateLimit(
    scope: string,
    userId: string,
    max: number,
    windowSeconds: number,
  ): Promise<void> {
    const result = await this.database.query<{ count: number }>(
      `insert into auth_rate_limits (rate_key, window_start, count)
       values ($1, now(), 1)
       on conflict (rate_key) do update
         set count = case
               when auth_rate_limits.window_start < now() - make_interval(secs => $2::double precision)
               then 1 else auth_rate_limits.count + 1
             end,
             window_start = case
               when auth_rate_limits.window_start < now() - make_interval(secs => $2::double precision)
               then now() else auth_rate_limits.window_start
             end
       returning count`,
      [`community:${scope}:${userId}`, windowSeconds],
    );
    if ((result.rows[0]?.count ?? 0) > max) {
      throw new HttpException(
        {
          code: 'COMMUNITY_RATE_LIMITED',
          message: 'Too many community actions. Try again later.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private mapPost(row: PostRow): DiscussionPost {
    return {
      id: row.id,
      authorName: row.author_name,
      bodyHtml: row.body_html,
      status: row.status,
      createdAt: row.created_at.toISOString(),
    };
  }
}
