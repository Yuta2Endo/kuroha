import { randomUUID } from 'node:crypto';

import {
  UnauthorizedException,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { SessionGuard } from '../src/auth/session.guard';
import type { DatabaseService } from '../src/database/database.service';
import { trustedTestDatabase } from './test-database';
import { loadApiEnv } from '../src/env';

type TestUser = { id: string; email: string; name: string };

describe('Community and moderation (e2e)', () => {
  let app: INestApplication;
  let database: DatabaseService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(SessionGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          const userId = req.headers['x-test-user'];
          if (!userId || typeof userId !== 'string') {
            throw new UnauthorizedException({
              code: 'UNAUTHENTICATED',
              message: 'Test user header is required.',
            });
          }
          req.auth = {
            user: {
              id: userId,
              email: `${userId}@example.test`,
              displayName: 'Test User',
              locale: 'en',
              preferences: {},
              emailVerified: true,
              createdAt: new Date().toISOString(),
            },
            sessionId: randomUUID(),
            sessionToken: 'test-session-token',
          };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app, loadApiEnv());
    await app.init();
    database = trustedTestDatabase(app);
  });

  beforeEach(async () => {
    await database.query(
      `truncate table notifications, moderation_actions, content_reports,
       discussion_posts, discussion_threads, wiki_community_settings,
       notification_preferences, auth_rate_limits, search_documents, media_assets, page_tags,
       page_categories, wiki_tags, wiki_categories, page_revisions, pages,
       wiki_themes, audit_events, wiki_role_assignments, wiki_memberships,
       wiki_domains, wikis, "user" restart identity cascade`,
    );
    await database.query(
      `update audit_chain_state set last_sequence = 0, last_hash = repeat('0', 64) where id = true`,
    );
  });

  afterAll(async () => {
    await app.close();
  });

  async function createUser(): Promise<TestUser> {
    const id = randomUUID();
    const email = `${id}@example.test`;
    const name = `User ${id.slice(0, 8)}`;
    await database.query(
      `insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
       values ($1, $2, $3, true, now(), now())`,
      [id, name, email],
    );
    return { id, email, name };
  }

  function as(user: TestUser) {
    return { 'x-test-user': user.id };
  }

  async function createWiki(
    owner: TestUser,
    slug: string,
    visibility: 'public' | 'unlisted' | 'private' = 'public',
  ) {
    const response = await request(app.getHttpServer())
      .post('/api/v1/wikis')
      .set(as(owner))
      .send({ slug, name: slug })
      .expect(201);
    const wiki = response.body as { id: string; slug: string };
    if (visibility !== 'private') {
      await request(app.getHttpServer())
        .patch(`/api/v1/wikis/${wiki.id}`)
        .set(as(owner))
        .send({ visibility })
        .expect(200);
    }
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/activate`)
      .set(as(owner))
      .expect(201);
    return wiki;
  }

  async function addMember(
    owner: TestUser,
    wikiId: string,
    user: TestUser,
    role: 'admin' | 'editor' | 'moderator' | 'member',
  ) {
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiId}/members`)
      .set(as(owner))
      .send({ email: user.email, role })
      .expect(201);
  }

  async function createPublishedPage(owner: TestUser, wikiId: string, slug: string) {
    const page = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiId}/pages`)
      .set(as(owner))
      .send({
        title: 'Discussion page',
        slug,
        summary: 'A page with a talk thread.',
        content: 'Article body.',
      })
      .expect(201);
    const pageId = (page.body as { id: string }).id;
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wikiId}/pages/${pageId}/publish`)
      .set(as(owner))
      .expect(201);
    return pageId;
  }

  it('runs discussion, report, hide, restore, lock, notification, and resolve flows', async () => {
    const owner = await createUser();
    const member = await createUser();
    const moderator = await createUser();
    const wiki = await createWiki(owner, 'community-wiki');
    await addMember(owner, wiki.id, member, 'member');
    await addMember(owner, wiki.id, moderator, 'moderator');
    const pageId = await createPublishedPage(owner, wiki.id, 'talk-page');

    const thread = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/discussions`)
      .set(as(owner))
      .send({
        pageId,
        title: 'A community thread',
        body: 'Initial **discussion** body.',
      })
      .expect(201);
    const threadId = (thread.body as { id: string }).id;

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/discussions/${threadId}/posts`)
      .set(as(member))
      .send({ body: 'A reply with <script>alert(1)</script> escaped.' })
      .expect(201);

    const forum = await request(app.getHttpServer())
      .get('/api/v1/public/wikis/community-wiki/discussions?pageSlug=talk-page')
      .expect(200);
    expect(forum.body.threads).toHaveLength(1);
    expect(forum.body.threads[0].posts).toHaveLength(1);
    expect(forum.body.threads[0].posts[0].bodyHtml).toContain('&lt;script&gt;');
    expect(forum.body.threads[0].posts[0].bodyHtml).not.toContain('<script>');

    const report = await request(app.getHttpServer())
      .post('/api/v1/reports')
      .set(as(member))
      .send({
        wikiId: wiki.id,
        targetType: 'thread',
        targetId: threadId,
        reasonCode: 'harassment',
        reasonText: 'Test report reason.',
      })
      .expect(201);
    const reportId = (report.body as { id: string }).id;

    await request(app.getHttpServer())
      .post('/api/v1/reports')
      .set(as(member))
      .send({
        wikiId: wiki.id,
        targetType: 'thread',
        targetId: threadId,
        reasonCode: 'spam',
      })
      .expect(409);

    await request(app.getHttpServer())
      .post('/api/v1/reports')
      .set(as(owner))
      .send({
        wikiId: wiki.id,
        targetType: 'thread',
        targetId: threadId,
        reasonCode: 'spam',
      })
      .expect(400);

    const queue = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/moderation/reports`)
      .set(as(moderator))
      .expect(200);
    expect(queue.body.openCount).toBe(1);
    expect(queue.body.reports[0].targetPreview).toBe('A community thread');

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/moderation/reports`)
      .set(as(member))
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/moderation/reports/${reportId}/actions`)
      .set(as(moderator))
      .send({ action: 'hide_thread', reasonCode: 'harassment' })
      .expect(201);

    const hidden = await request(app.getHttpServer())
      .get('/api/v1/public/wikis/community-wiki/discussions?pageSlug=talk-page')
      .expect(200);
    expect(hidden.body.threads).toHaveLength(0);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/discussions/${threadId}/posts`)
      .set(as(member))
      .send({ body: 'Hidden thread reply.' })
      .expect(404);

    const notifications = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set(as(owner))
      .expect(200);
    expect(notifications.body.notifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'moderation.action',
          href: '/w/community-wiki/talk/talk-page',
        }),
      ]),
    );

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/moderation/reports/${reportId}/actions`)
      .set(as(moderator))
      .send({ action: 'restore_thread', reasonCode: 'policy' })
      .expect(201);
    const restored = await request(app.getHttpServer())
      .get('/api/v1/public/wikis/community-wiki/discussions?pageSlug=talk-page')
      .expect(200);
    expect(restored.body.threads).toHaveLength(1);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/moderation/reports/${reportId}/actions`)
      .set(as(moderator))
      .send({ action: 'resolve_report', reasonCode: 'harassment' })
      .expect(201);

    const secondReport = await request(app.getHttpServer())
      .post('/api/v1/reports')
      .set(as(member))
      .send({
        wikiId: wiki.id,
        targetType: 'thread',
        targetId: threadId,
        reasonCode: 'off_topic',
      })
      .expect(201);
    const secondReportId = (secondReport.body as { id: string }).id;

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/moderation/reports/${secondReportId}/actions`)
      .set(as(moderator))
      .send({ action: 'lock_thread', reasonCode: 'policy' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/discussions/${threadId}/posts`)
      .set(as(member))
      .send({ body: 'Locked reply.' })
      .expect(409);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/moderation/reports/${secondReportId}/actions`)
      .set(as(moderator))
      .send({ action: 'resolve_report', reasonCode: 'policy' })
      .expect(201);
    const resolvedQueue = await request(app.getHttpServer())
      .get(`/api/v1/wikis/${wiki.id}/moderation/reports?status=resolved`)
      .set(as(moderator))
      .expect(200);
    expect(
      resolvedQueue.body.reports.some((item: { id: string }) => item.id === secondReportId),
    ).toBe(true);
  });

  it('rate limits thread creation per user', async () => {
    const owner = await createUser();
    const wiki = await createWiki(owner, 'rate-limit-wiki');
    const pageId = await createPublishedPage(owner, wiki.id, 'rate-limit-page');

    for (let index = 0; index < 5; index += 1) {
      await request(app.getHttpServer())
        .post(`/api/v1/wikis/${wiki.id}/discussions`)
        .set(as(owner))
        .send({ pageId, title: `Thread ${index}`, body: 'A thread body.' })
        .expect(201);
    }
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/discussions`)
      .set(as(owner))
      .send({ pageId, title: 'Thread 6', body: 'Too many threads.' })
      .expect(429);
  });

  it('enforces notification ownership and preferences', async () => {
    const owner = await createUser();
    const member = await createUser();
    const outsider = await createUser();
    const wiki = await createWiki(owner, 'notification-wiki');
    await addMember(owner, wiki.id, member, 'member');
    const pageId = await createPublishedPage(owner, wiki.id, 'notice-page');

    const thread = await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/discussions`)
      .set(as(member))
      .send({ pageId, title: 'Member thread', body: 'Please reply.' })
      .expect(201);
    const threadId = (thread.body as { id: string }).id;

    await request(app.getHttpServer())
      .patch('/api/v1/notifications/preferences')
      .set(as(member))
      .send({ inAppEnabled: false })
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/discussions/${threadId}/posts`)
      .set(as(owner))
      .send({ body: 'A reply while notifications are off.' })
      .expect(201);

    const memberNotifications = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set(as(member))
      .expect(200);
    expect(
      memberNotifications.body.notifications.some(
        (item: { type: string }) => item.type === 'discussion.reply',
      ),
    ).toBe(false);

    await request(app.getHttpServer())
      .patch('/api/v1/notifications/preferences')
      .set(as(member))
      .send({ inAppEnabled: true })
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/discussions/${threadId}/posts`)
      .set(as(owner))
      .send({ body: 'A reply with notifications on.' })
      .expect(201);

    const list = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set(as(member))
      .expect(200);
    const reply = list.body.notifications.find(
      (item: { type: string }) => item.type === 'discussion.reply',
    );
    expect(reply).toBeTruthy();
    expect(list.body.unread).toBeGreaterThan(0);

    await request(app.getHttpServer())
      .post(`/api/v1/notifications/${reply.id}/read`)
      .set(as(outsider))
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/v1/notifications/${reply.id}/read`)
      .set(as(member))
      .expect(204);
    await request(app.getHttpServer())
      .post('/api/v1/notifications/read-all')
      .set(as(member))
      .expect(204);
  });

  it('honors discussions and reporting settings and tenant boundaries', async () => {
    const owner = await createUser();
    const member = await createUser();
    const outsider = await createUser();
    const wiki = await createWiki(owner, 'settings-wiki');
    const otherWiki = await createWiki(owner, 'other-settings-wiki', 'private');
    await addMember(owner, wiki.id, member, 'member');
    const pageId = await createPublishedPage(owner, wiki.id, 'settings-page');
    const otherPageId = await createPublishedPage(owner, otherWiki.id, 'private-page');

    const settings = await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}/community/settings`)
      .set(as(owner))
      .send({ discussionsEnabled: false, reportsEnabled: false })
      .expect(200);
    expect(settings.body.discussionsEnabled).toBe(false);

    const forum = await request(app.getHttpServer())
      .get('/api/v1/public/wikis/settings-wiki/discussions?pageSlug=settings-page')
      .expect(200);
    expect(forum.body.settings.discussionsEnabled).toBe(false);
    expect(forum.body.threads).toHaveLength(0);

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/discussions`)
      .set(as(member))
      .send({ pageId, title: 'Disabled thread', body: 'Should fail.' })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}/community/settings`)
      .set(as(member))
      .send({ discussionsEnabled: true })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/reports')
      .set(as(outsider))
      .send({
        wikiId: otherWiki.id,
        targetType: 'page',
        targetId: otherPageId,
        reasonCode: 'abuse',
      })
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/v1/wikis/${otherWiki.id}/moderation/reports`)
      .set(as(outsider))
      .expect(404);
  });
});
