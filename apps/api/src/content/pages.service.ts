import { createHash } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PageDetail, PageDiffLine, PageRevisionDetail, PageSummary } from '@kuroha/contracts';
import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';
import { SearchService } from '../search/search.service';
import { AuditService } from '../tenancy/audit.service';
import { isUniqueViolation } from '../tenancy/wikis.service';
import { PAGE_SLUG_PATTERN } from './page.dto';
import {
  mapPageDetail,
  mapPageSummary,
  mapRevisionDetail,
  mapRevisionSummary,
  mapPublicPage,
  mapPublicPageSummary,
  type PageRow,
  type PublicPageRow,
  type RevisionRow,
  type TaxonomyMaps,
} from './page.types';
import { MarkdownService, RENDERER_VERSION } from './markdown.service';

const RESERVED_PAGE_SLUGS = new Set([
  'settings',
  'new',
  'edit',
  'history',
  'admin',
  'api',
  'pages',
  'wiki',
  'search',
]);

const PAGE_STATUSES = new Set([
  'draft',
  'review_pending',
  'changes_requested',
  'published',
  'archived',
]);

export type PageInput = {
  title: string;
  slug: string;
  summary?: string;
  language?: string;
  content: string;
  editSummary?: string;
  categorySlugs?: string[];
  tags?: string[];
};

export type PageUpdateInput = Partial<PageInput> & { content: string };

export function assertValidPageSlug(slug: string): void {
  if (!PAGE_SLUG_PATTERN.test(slug) || RESERVED_PAGE_SLUGS.has(slug)) {
    throw new BadRequestException({
      code: 'PAGE_SLUG_INVALID',
      message: 'Choose a page slug of 1–80 lowercase letters, numbers, or hyphens.',
    });
  }
}

function normalizeTaxonomySlug(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug || slug.length > 40) {
    throw new BadRequestException({
      code: 'TAXONOMY_SLUG_INVALID',
      message: 'Categories and tags must use lowercase letters, numbers, or hyphens.',
    });
  }
  return slug;
}

function humanize(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function contentHash(source: string): string {
  return createHash('sha256').update(source, 'utf8').digest('hex');
}

function diffLines(before: string, after: string): PageDiffLine[] {
  const a = before.split('\n');
  const b = after.split('\n');
  const n = a.length;
  const m = b.length;

  if (n * m > 2_000_000) {
    return [
      ...a.map((text) => ({ type: 'removed' as const, text })),
      ...b.map((text) => ({ type: 'added' as const, text })),
    ];
  }

  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i]![j] =
        a[i] === b[j]
          ? (dp[i + 1]![j + 1] ?? 0) + 1
          : Math.max(dp[i + 1]![j] ?? 0, dp[i]![j + 1] ?? 0);
    }
  }

  const lines: PageDiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lines.push({ type: 'same', text: a[i] ?? '' });
      i += 1;
      j += 1;
    } else if ((dp[i + 1]![j] ?? 0) >= (dp[i]![j + 1] ?? 0)) {
      lines.push({ type: 'removed', text: a[i] ?? '' });
      i += 1;
    } else {
      lines.push({ type: 'added', text: b[j] ?? '' });
      j += 1;
    }
  }
  while (i < n) {
    lines.push({ type: 'removed', text: a[i] ?? '' });
    i += 1;
  }
  while (j < m) {
    lines.push({ type: 'added', text: b[j] ?? '' });
    j += 1;
  }
  return lines;
}

@Injectable()
export class PagesService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(MarkdownService) private readonly markdown: MarkdownService,
    @Inject(SearchService) private readonly search: SearchService,
  ) {}

  async list(wikiId: string, status?: string): Promise<PageSummary[]> {
    if (status && !PAGE_STATUSES.has(status)) {
      throw new BadRequestException({
        code: 'PAGE_STATUS_INVALID',
        message: 'Unknown page status filter.',
      });
    }

    const result = await this.database.query<PageRow>(
      `select id, wiki_id, slug, title, summary, status, language, revision_seq,
              current_revision_id, published_revision_id, published_at, created_at, updated_at
         from pages
        where wiki_id = $1
          and deleted_at is null
          and ($2::text is null or status = $2)
        order by updated_at desc
        limit 100`,
      [wikiId, status ?? null],
    );
    const taxonomy = await this.loadTaxonomy(result.rows.map((row) => row.id));
    return result.rows.map((row) =>
      mapPageSummary(row, taxonomy.categories.get(row.id), taxonomy.tags.get(row.id)),
    );
  }

  async get(wikiId: string, pageId: string): Promise<PageDetail> {
    const page = await this.findPage(wikiId, pageId);
    if (!page) {
      throw new NotFoundException({ code: 'PAGE_NOT_FOUND', message: 'Page not found.' });
    }
    const current = await this.findRevisionById(page.current_revision_id);
    if (!current) {
      throw new NotFoundException({ code: 'PAGE_NOT_FOUND', message: 'Page not found.' });
    }
    const published = page.published_revision_id
      ? await this.findRevisionById(page.published_revision_id)
      : null;
    const taxonomy = await this.loadTaxonomy([page.id]);
    return mapPageDetail(
      page,
      this.toRevisionDetail(current),
      published ? this.toRevisionDetail(published) : null,
      taxonomy.categories.get(page.id),
      taxonomy.tags.get(page.id),
    );
  }

  async create(wikiId: string, userId: string, input: PageInput): Promise<PageDetail> {
    assertValidPageSlug(input.slug);
    const rendered = this.markdown.render(input.content);

    try {
      const pageId = await this.database.withTransaction(async (client) => {
        await this.assertWikiCanWrite(client, wikiId);
        const inserted = await client.query<{ id: string }>(
          `insert into pages
            (wiki_id, slug, title, summary, status, language, created_by, updated_by)
           values ($1, $2, $3, $4, 'draft', $5, $6, $6)
           returning id`,
          [wikiId, input.slug, input.title, input.summary ?? '', input.language ?? 'en', userId],
        );
        const pageId = inserted.rows[0]?.id;
        if (!pageId) {
          throw new Error('Page insert returned no row.');
        }

        const revision = await client.query<{ id: string }>(
          `insert into page_revisions
            (wiki_id, page_id, revision_number, content_source, rendered_content,
             content_hash, renderer_version, summary, author_id)
           values ($1, $2, 1, $3, $4, $5, $6, $7, $8)
           returning id`,
          [
            wikiId,
            pageId,
            input.content,
            rendered.html,
            contentHash(input.content),
            RENDERER_VERSION,
            input.editSummary?.trim() || 'Initial revision',
            userId,
          ],
        );
        const revisionId = revision.rows[0]?.id;
        if (!revisionId) {
          throw new Error('Revision insert returned no row.');
        }

        await client.query(
          `update pages
              set current_revision_id = $2, revision_seq = 1, updated_by = $3
            where id = $1`,
          [pageId, revisionId, userId],
        );
        await this.attachTaxonomy(client, wikiId, pageId, input.categorySlugs, input.tags);
        await this.audit.record(
          {
            actorUserId: userId,
            wikiId,
            action: 'page.created',
            targetType: 'page',
            targetId: pageId,
            metadataRedacted: { slug: input.slug, revisionNumber: 1 },
          },
          client,
        );
        return pageId;
      });

      await this.search.safeReindexPage(wikiId, pageId);
      return this.get(wikiId, pageId);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'PAGE_SLUG_TAKEN',
          message: 'That page slug is already in use in this Wiki.',
        });
      }
      throw error;
    }
  }

  async update(
    wikiId: string,
    pageId: string,
    userId: string,
    input: PageUpdateInput,
  ): Promise<PageDetail> {
    const rendered = this.markdown.render(input.content);
    if (input.slug !== undefined) {
      assertValidPageSlug(input.slug);
    }

    try {
      await this.database.withTransaction(async (client) => {
        const page = await this.findPage(wikiId, pageId, client, true);
        if (!page) {
          throw new NotFoundException({ code: 'PAGE_NOT_FOUND', message: 'Page not found.' });
        }
        if (page.status === 'archived') {
          throw new ConflictException({
            code: 'PAGE_ARCHIVED',
            message: 'Restore the page before editing it.',
          });
        }
        if (page.status === 'review_pending') {
          throw new ConflictException({
            code: 'PAGE_IN_REVIEW',
            message: 'This page is awaiting review. Request changes before editing.',
          });
        }

        const revisionNumber = page.revision_seq + 1;
        const revision = await client.query<{ id: string }>(
          `insert into page_revisions
            (wiki_id, page_id, revision_number, parent_revision_id, content_source,
             rendered_content, content_hash, renderer_version, summary, author_id)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           returning id`,
          [
            wikiId,
            pageId,
            revisionNumber,
            page.current_revision_id,
            input.content,
            rendered.html,
            contentHash(input.content),
            RENDERER_VERSION,
            input.editSummary?.trim() || `Revision ${revisionNumber}`,
            userId,
          ],
        );
        const revisionId = revision.rows[0]?.id;
        if (!revisionId) {
          throw new Error('Revision insert returned no row.');
        }

        await client.query(
          `update pages
              set title = coalesce($3, title),
                  slug = coalesce($4, slug),
                  summary = coalesce($5, summary),
                  language = coalesce($6, language),
                  current_revision_id = $2,
                  revision_seq = $7,
                  status = 'draft',
                  updated_by = $8
            where id = $1`,
          [
            pageId,
            revisionId,
            input.title ?? null,
            input.slug ?? null,
            input.summary ?? null,
            input.language ?? null,
            revisionNumber,
            userId,
          ],
        );
        await this.attachTaxonomy(client, wikiId, pageId, input.categorySlugs, input.tags);
        await this.audit.record(
          {
            actorUserId: userId,
            wikiId,
            action: 'page.updated',
            targetType: 'page',
            targetId: pageId,
            metadataRedacted: { revisionNumber },
          },
          client,
        );
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'PAGE_SLUG_TAKEN',
          message: 'That page slug is already in use in this Wiki.',
        });
      }
      throw error;
    }

    await this.search.safeReindexPage(wikiId, pageId);
    return this.get(wikiId, pageId);
  }

  async submit(wikiId: string, pageId: string, userId: string): Promise<PageDetail> {
    const result = await this.database.query(
      `update pages set status = 'review_pending', updated_by = $3
        where id = $1 and wiki_id = $2 and status in ('draft', 'changes_requested')
        returning id`,
      [pageId, wikiId, userId],
    );
    if ((result.rowCount ?? 0) === 0) {
      await this.assertPageExists(wikiId, pageId);
      throw new ConflictException({
        code: 'INVALID_PAGE_TRANSITION',
        message: 'Only a draft or a page with requested changes can be submitted for review.',
      });
    }
    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'page.submitted',
      targetType: 'page',
      targetId: pageId,
    });
    return this.get(wikiId, pageId);
  }

  async requestChanges(
    wikiId: string,
    pageId: string,
    userId: string,
    reason: string,
  ): Promise<PageDetail> {
    const result = await this.database.query(
      `update pages set status = 'changes_requested', updated_by = $3
        where id = $1 and wiki_id = $2 and status = 'review_pending'
        returning id`,
      [pageId, wikiId, userId],
    );
    if ((result.rowCount ?? 0) === 0) {
      await this.assertPageExists(wikiId, pageId);
      throw new ConflictException({
        code: 'INVALID_PAGE_TRANSITION',
        message: 'Only a page awaiting review can receive requested changes.',
      });
    }
    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'page.changes_requested',
      targetType: 'page',
      targetId: pageId,
      reason,
    });
    return this.get(wikiId, pageId);
  }

  async publish(wikiId: string, pageId: string, userId: string): Promise<PageDetail> {
    const page = await this.findPage(wikiId, pageId);
    if (!page) {
      throw new NotFoundException({ code: 'PAGE_NOT_FOUND', message: 'Page not found.' });
    }
    if (page.status !== 'draft' && page.status !== 'review_pending') {
      throw new ConflictException({
        code: 'INVALID_PAGE_TRANSITION',
        message: 'Only a draft or reviewed page can be published.',
      });
    }
    const revision = await this.findRevisionById(page.current_revision_id);
    if (!revision || revision.content_source.trim().length === 0) {
      throw new BadRequestException({
        code: 'PAGE_CONTENT_EMPTY',
        message: 'Add article content before publishing.',
      });
    }

    await this.database.query(
      `update pages
          set status = 'published',
              published_revision_id = current_revision_id,
              published_at = now(),
              updated_by = $3
        where id = $1 and wiki_id = $2`,
      [pageId, wikiId, userId],
    );
    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'page.published',
      targetType: 'page',
      targetId: pageId,
      metadataRedacted: { revisionNumber: page.revision_seq },
    });
    await this.search.safeReindexPage(wikiId, pageId);
    return this.get(wikiId, pageId);
  }

  async archive(
    wikiId: string,
    pageId: string,
    userId: string,
    reason?: string,
  ): Promise<PageDetail> {
    const result = await this.database.query(
      `update pages
          set status = 'archived', archived_at = now(), updated_by = $3
        where id = $1 and wiki_id = $2 and status <> 'archived'
        returning id`,
      [pageId, wikiId, userId],
    );
    if ((result.rowCount ?? 0) === 0) {
      await this.assertPageExists(wikiId, pageId);
      throw new ConflictException({
        code: 'INVALID_PAGE_TRANSITION',
        message: 'This page is already archived.',
      });
    }
    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'page.archived',
      targetType: 'page',
      targetId: pageId,
      reason,
    });
    await this.search.safeRemovePage(wikiId, pageId);
    return this.get(wikiId, pageId);
  }

  async listRevisions(wikiId: string, pageId: string) {
    await this.assertPageExists(wikiId, pageId);
    const result = await this.database.query<RevisionRow>(
      `select r.id, r.wiki_id, r.page_id, r.revision_number, r.parent_revision_id,
              r.content_source, r.rendered_content, r.content_hash, r.renderer_version,
              r.summary, r.author_id, u.name as author_name, r.created_at
         from page_revisions r
         join "user" u on u.id = r.author_id
        where r.wiki_id = $1 and r.page_id = $2
        order by r.revision_number desc`,
      [wikiId, pageId],
    );
    return result.rows.map(mapRevisionSummary);
  }

  async getRevision(
    wikiId: string,
    pageId: string,
    revisionId: string,
  ): Promise<PageRevisionDetail> {
    const revision = await this.findRevision(wikiId, pageId, revisionId);
    if (!revision) {
      throw new NotFoundException({ code: 'REVISION_NOT_FOUND', message: 'Revision not found.' });
    }
    return this.toRevisionDetail(revision);
  }

  async restore(
    wikiId: string,
    pageId: string,
    revisionId: string,
    userId: string,
  ): Promise<PageDetail> {
    const historical = await this.findRevision(wikiId, pageId, revisionId);
    if (!historical) {
      throw new NotFoundException({ code: 'REVISION_NOT_FOUND', message: 'Revision not found.' });
    }
    const rendered = this.markdown.render(historical.content_source);

    await this.database.withTransaction(async (client) => {
      const page = await this.findPage(wikiId, pageId, client, true);
      if (!page) {
        throw new NotFoundException({ code: 'PAGE_NOT_FOUND', message: 'Page not found.' });
      }
      if (page.status === 'archived') {
        throw new ConflictException({
          code: 'PAGE_ARCHIVED',
          message: 'Restore the archived page before restoring a revision.',
        });
      }
      const revisionNumber = page.revision_seq + 1;
      const inserted = await client.query<{ id: string }>(
        `insert into page_revisions
          (wiki_id, page_id, revision_number, parent_revision_id, content_source,
           rendered_content, content_hash, renderer_version, summary, author_id)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         returning id`,
        [
          wikiId,
          pageId,
          revisionNumber,
          page.current_revision_id,
          historical.content_source,
          rendered.html,
          contentHash(historical.content_source),
          RENDERER_VERSION,
          `Restored revision ${historical.revision_number}`,
          userId,
        ],
      );
      const newRevisionId = inserted.rows[0]?.id;
      if (!newRevisionId) {
        throw new Error('Revision insert returned no row.');
      }
      await client.query(
        `update pages
            set current_revision_id = $2, revision_seq = $3, status = 'draft', updated_by = $4
          where id = $1`,
        [pageId, newRevisionId, revisionNumber, userId],
      );
      await this.audit.record(
        {
          actorUserId: userId,
          wikiId,
          action: 'page.revision_restored',
          targetType: 'page',
          targetId: pageId,
          metadataRedacted: {
            restoredRevision: historical.revision_number,
            newRevision: revisionNumber,
          },
        },
        client,
      );
    });

    await this.search.safeReindexPage(wikiId, pageId);
    return this.get(wikiId, pageId);
  }

  async diff(
    wikiId: string,
    pageId: string,
    fromRevisionId: string,
    toRevisionId?: string,
  ): Promise<{ fromRevision: number; toRevision: number; lines: PageDiffLine[] }> {
    const from = await this.findRevision(wikiId, pageId, fromRevisionId);
    if (!from) {
      throw new NotFoundException({ code: 'REVISION_NOT_FOUND', message: 'Revision not found.' });
    }
    const to = toRevisionId
      ? await this.findRevision(wikiId, pageId, toRevisionId)
      : await this.findCurrentRevision(wikiId, pageId);
    if (!to) {
      throw new NotFoundException({ code: 'REVISION_NOT_FOUND', message: 'Revision not found.' });
    }
    return {
      fromRevision: from.revision_number,
      toRevision: to.revision_number,
      lines: diffLines(from.content_source, to.content_source),
    };
  }

  preview(content: string): { html: string; headings: PageRevisionDetail['headings'] } {
    return this.markdown.render(content);
  }

  async listCategories(wikiId: string) {
    const result = await this.database.query<{ id: string; slug: string; name: string }>(
      `select id, slug, name from wiki_categories where wiki_id = $1 order by name`,
      [wikiId],
    );
    return result.rows;
  }

  async createCategory(wikiId: string, userId: string, slug: string, name: string) {
    const result = await this.database.query<{ id: string; slug: string; name: string }>(
      `insert into wiki_categories (wiki_id, slug, name)
       values ($1, $2, $3)
       on conflict (wiki_id, slug) do update set name = excluded.name
       returning id, slug, name`,
      [wikiId, normalizeTaxonomySlug(slug), name.trim()],
    );
    const category = result.rows[0];
    if (!category) {
      throw new Error('Category upsert returned no row.');
    }
    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'wiki.category_created',
      targetType: 'category',
      targetId: category.id,
      metadataRedacted: { slug },
    });
    return category;
  }

  async listTags(wikiId: string) {
    const result = await this.database.query<{ id: string; slug: string; name: string }>(
      `select id, slug, name from wiki_tags where wiki_id = $1 order by name`,
      [wikiId],
    );
    return result.rows;
  }

  async createTag(wikiId: string, userId: string, slug: string, name: string) {
    const result = await this.database.query<{ id: string; slug: string; name: string }>(
      `insert into wiki_tags (wiki_id, slug, name)
       values ($1, $2, $3)
       on conflict (wiki_id, slug) do update set name = excluded.name
       returning id, slug, name`,
      [wikiId, normalizeTaxonomySlug(slug), name.trim()],
    );
    const tag = result.rows[0];
    if (!tag) {
      throw new Error('Tag upsert returned no row.');
    }
    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'wiki.tag_created',
      targetType: 'tag',
      targetId: tag.id,
      metadataRedacted: { slug },
    });
    return tag;
  }

  async publicList(wikiSlug: string) {
    const wiki = await this.publicWiki(wikiSlug);
    const result = await this.database.query<{
      id: string;
      slug: string;
      title: string;
      summary: string;
      published_at: Date;
      updated_at: Date;
    }>(
      `select p.id, p.slug, p.title, p.summary,
              coalesce(p.published_at, p.updated_at) as published_at, p.updated_at
         from pages p
        where p.wiki_id = $1
          and p.published_revision_id is not null
          and p.deleted_at is null
          and p.status <> 'archived'
        order by coalesce(p.published_at, p.updated_at) desc
        limit 50`,
      [wiki.id],
    );
    return result.rows.map((row) =>
      mapPublicPageSummary({
        ...row,
        wiki_slug: wiki.slug,
        language: '',
        revision_number: 0,
        content_source: '',
        rendered_content: '',
        author_name: '',
      }),
    );
  }

  async publicGet(wikiSlug: string, pageSlug: string) {
    const wiki = await this.publicWiki(wikiSlug);
    const result = await this.database.query<PublicPageRow>(
      `select p.id, w.slug as wiki_slug, p.slug, p.title, p.summary, p.language,
              coalesce(p.published_at, p.updated_at) as published_at, p.updated_at,
              r.revision_number, r.content_source, r.rendered_content,
              u.name as author_name
         from pages p
         join wikis w on w.id = p.wiki_id
         join page_revisions r on r.id = p.published_revision_id
         join "user" u on u.id = r.author_id
        where w.id = $1
          and p.slug = $2
          and p.published_revision_id is not null
          and p.deleted_at is null
          and p.status <> 'archived'`,
      [wiki.id, pageSlug],
    );
    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'PAGE_NOT_FOUND', message: 'Page not found.' });
    }
    const rendered = this.markdown.render(row.content_source);
    const taxonomy = await this.loadTaxonomy([row.id]);
    return mapPublicPage(
      row,
      rendered.headings,
      taxonomy.categories.get(row.id),
      taxonomy.tags.get(row.id),
    );
  }

  private async publicWiki(slug: string): Promise<{ id: string; slug: string }> {
    const result = await this.database.query<{ id: string; slug: string }>(
      `select id, slug
         from wikis
        where slug = $1 and status = 'active' and visibility <> 'private'`,
      [slug],
    );
    const wiki = result.rows[0];
    if (!wiki) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }
    return wiki;
  }

  private async findPage(
    wikiId: string,
    pageId: string,
    client?: PoolClient,
    forUpdate = false,
  ): Promise<PageRow | null> {
    const sql = `select id, wiki_id, slug, title, summary, status, language, revision_seq,
              current_revision_id, published_revision_id, published_at, created_at, updated_at
         from pages
        where id = $1 and wiki_id = $2 and deleted_at is null
        ${forUpdate ? 'for update' : ''}`;
    const values = [pageId, wikiId];
    const result = client
      ? await client.query<PageRow>(sql, values)
      : await this.database.query<PageRow>(sql, values);
    return result.rows[0] ?? null;
  }

  private async assertPageExists(wikiId: string, pageId: string): Promise<void> {
    const page = await this.findPage(wikiId, pageId);
    if (!page) {
      throw new NotFoundException({ code: 'PAGE_NOT_FOUND', message: 'Page not found.' });
    }
  }

  private async assertWikiCanWrite(client: PoolClient, wikiId: string): Promise<void> {
    const result = await client.query<{ id: string }>(
      `select id from wikis where id = $1 and status in ('draft', 'active')`,
      [wikiId],
    );
    if (!result.rows[0]) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }
  }

  private async findRevisionById(revisionId: string): Promise<RevisionRow | null> {
    const result = await this.database.query<RevisionRow>(
      `select r.id, r.wiki_id, r.page_id, r.revision_number, r.parent_revision_id,
              r.content_source, r.rendered_content, r.content_hash, r.renderer_version,
              r.summary, r.author_id, u.name as author_name, r.created_at
         from page_revisions r
         join "user" u on u.id = r.author_id
        where r.id = $1`,
      [revisionId],
    );
    return result.rows[0] ?? null;
  }

  private async findRevision(
    wikiId: string,
    pageId: string,
    revisionId: string,
  ): Promise<RevisionRow | null> {
    const result = await this.database.query<RevisionRow>(
      `select r.id, r.wiki_id, r.page_id, r.revision_number, r.parent_revision_id,
              r.content_source, r.rendered_content, r.content_hash, r.renderer_version,
              r.summary, r.author_id, u.name as author_name, r.created_at
         from page_revisions r
         join "user" u on u.id = r.author_id
        where r.id = $1 and r.page_id = $2 and r.wiki_id = $3`,
      [revisionId, pageId, wikiId],
    );
    return result.rows[0] ?? null;
  }

  private async findCurrentRevision(wikiId: string, pageId: string): Promise<RevisionRow | null> {
    const result = await this.database.query<RevisionRow>(
      `select r.id, r.wiki_id, r.page_id, r.revision_number, r.parent_revision_id,
              r.content_source, r.rendered_content, r.content_hash, r.renderer_version,
              r.summary, r.author_id, u.name as author_name, r.created_at
         from pages p
         join page_revisions r on r.id = p.current_revision_id
         join "user" u on u.id = r.author_id
        where p.id = $1 and p.wiki_id = $2`,
      [pageId, wikiId],
    );
    return result.rows[0] ?? null;
  }

  private toRevisionDetail(row: RevisionRow): PageRevisionDetail {
    const rendered = this.markdown.render(row.content_source);
    return mapRevisionDetail(row, rendered.headings);
  }

  private async loadTaxonomy(pageIds: string[]): Promise<TaxonomyMaps> {
    const categories = new Map<string, ReturnType<typeof mapPageSummary>['categories']>();
    const tags = new Map<string, ReturnType<typeof mapPageSummary>['tags']>();
    if (pageIds.length === 0) {
      return { categories, tags };
    }

    const categoryRows = await this.database.query<{
      page_id: string;
      id: string;
      slug: string;
      name: string;
    }>(
      `select pc.page_id, c.id, c.slug, c.name
         from page_categories pc
         join wiki_categories c on c.id = pc.category_id
        where pc.page_id = any($1::uuid[])
        order by c.name`,
      [pageIds],
    );
    for (const row of categoryRows.rows) {
      const list = categories.get(row.page_id) ?? [];
      list.push({ id: row.id, slug: row.slug, name: row.name });
      categories.set(row.page_id, list);
    }

    const tagRows = await this.database.query<{
      page_id: string;
      id: string;
      slug: string;
      name: string;
    }>(
      `select pt.page_id, t.id, t.slug, t.name
         from page_tags pt
         join wiki_tags t on t.id = pt.tag_id
        where pt.page_id = any($1::uuid[])
        order by t.name`,
      [pageIds],
    );
    for (const row of tagRows.rows) {
      const list = tags.get(row.page_id) ?? [];
      list.push({ id: row.id, slug: row.slug, name: row.name });
      tags.set(row.page_id, list);
    }

    return { categories, tags };
  }

  private async attachTaxonomy(
    client: PoolClient,
    wikiId: string,
    pageId: string,
    categorySlugs?: string[],
    tags?: string[],
  ): Promise<void> {
    if (categorySlugs !== undefined) {
      await client.query(`delete from page_categories where page_id = $1`, [pageId]);
      const unique = Array.from(new Set(categorySlugs.map(normalizeTaxonomySlug)));
      for (const slug of unique) {
        const category = await client.query<{ id: string }>(
          `insert into wiki_categories (wiki_id, slug, name)
           values ($1, $2, $3)
           on conflict (wiki_id, slug) do update set name = wiki_categories.name
           returning id`,
          [wikiId, slug, humanize(slug)],
        );
        const categoryId = category.rows[0]?.id;
        if (categoryId) {
          await client.query(
            `insert into page_categories (wiki_id, page_id, category_id)
             values ($1, $2, $3) on conflict do nothing`,
            [wikiId, pageId, categoryId],
          );
        }
      }
    }

    if (tags !== undefined) {
      await client.query(`delete from page_tags where page_id = $1`, [pageId]);
      const seen = new Set<string>();
      for (const raw of tags) {
        const name = raw.trim();
        if (!name) {
          continue;
        }
        const slug = normalizeTaxonomySlug(name);
        if (seen.has(slug)) {
          continue;
        }
        seen.add(slug);
        const tag = await client.query<{ id: string }>(
          `insert into wiki_tags (wiki_id, slug, name)
           values ($1, $2, $3)
           on conflict (wiki_id, slug) do update set name = wiki_tags.name
           returning id`,
          [wikiId, slug, name],
        );
        const tagId = tag.rows[0]?.id;
        if (tagId) {
          await client.query(
            `insert into page_tags (wiki_id, page_id, tag_id)
             values ($1, $2, $3) on conflict do nothing`,
            [wikiId, pageId, tagId],
          );
        }
      }
    }
  }
}
