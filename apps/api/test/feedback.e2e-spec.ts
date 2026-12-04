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
type PlatformRole = 'platform_admin' | 'support' | 'auditor';

describe('Beta feedback (e2e)', () => {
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
            sessionCreatedAt: new Date().toISOString(),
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
      `truncate table beta_feedback, platform_access_reviews, support_access_grants,
       platform_staff, feature_flag_overrides, feature_flags, notifications,
       notification_preferences, moderation_actions, content_reports, discussion_posts,
       discussion_threads, wiki_community_settings, search_documents, media_assets,
       page_tags, page_categories, wiki_tags, wiki_categories, page_revisions, pages,
       wiki_themes, audit_events, wiki_role_assignments, wiki_memberships, wiki_domains,
       wikis, "user", auth_rate_limits restart identity cascade`,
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

  async function createPlatformStaff(user: TestUser, role: PlatformRole) {
    await database.query(
      `insert into platform_staff (user_id, role, status) values ($1, $2, 'active')`,
      [user.id, role],
    );
  }

  it('accepts feedback from an authenticated user', async () => {
    const user = await createUser();

    const response = await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set(as(user))
      .send({
        category: 'bug',
        message: 'The editor toolbar disappears on a narrow viewport.',
        pagePath: '/w/example/pages/new',
      })
      .expect(201);

    expect(response.body).toMatchObject({
      category: 'bug',
      status: 'open',
      pagePath: '/w/example/pages/new',
      reporterUserId: user.id,
      reporterEmail: user.email,
      triageNotes: null,
      triagedAt: null,
    });
    expect(response.body.id).toBeTruthy();
  });

  it('rejects anonymous feedback', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .send({ category: 'bug', message: 'Anonymous feedback should not be accepted.' })
      .expect(401);
  });

  it('validates the category, message length, and page path', async () => {
    const user = await createUser();

    await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set(as(user))
      .send({ category: 'praise', message: 'A category that does not exist.' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set(as(user))
      .send({ category: 'bug', message: 'short' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set(as(user))
      .send({ category: 'bug', message: 'Valid message here.', pagePath: 'https://evil.example' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set(as(user))
      .send({ category: 'bug', message: 'Valid message here.', unknownField: true })
      .expect(400);
  });

  it('rate limits repeated submissions from one user', async () => {
    const user = await createUser();

    for (let index = 0; index < 5; index += 1) {
      await request(app.getHttpServer())
        .post('/api/v1/feedback')
        .set(as(user))
        .send({ category: 'other', message: `Feedback message number ${index + 1}.` })
        .expect(201);
    }

    const response = await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set(as(user))
      .send({ category: 'other', message: 'This submission should be rate limited.' })
      .expect(429);

    expect(response.body.error.code).toBe('FEEDBACK_RATE_LIMITED');
  });

  it('lets support staff list and triage feedback with an audit trail', async () => {
    const reporter = await createUser();
    const staff = await createUser();
    await createPlatformStaff(staff, 'support');

    const created = await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set(as(reporter))
      .send({ category: 'accessibility', message: 'The focus ring is invisible on the tab list.' })
      .expect(201);

    const list = await request(app.getHttpServer())
      .get('/api/v1/platform/feedback')
      .set(as(staff))
      .expect(200);

    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].id).toBe(created.body.id);
    expect(list.body.counts).toMatchObject({ open: 1, triaged: 0, resolved: 0, dismissed: 0 });

    const triaged = await request(app.getHttpServer())
      .patch(`/api/v1/platform/feedback/${created.body.id}`)
      .set(as(staff))
      .send({ status: 'triaged', triageNotes: 'Confirmed; assigned to the design system backlog.' })
      .expect(200);

    expect(triaged.body).toMatchObject({
      status: 'triaged',
      triageNotes: 'Confirmed; assigned to the design system backlog.',
    });
    expect(triaged.body.triagedAt).toBeTruthy();

    const audit = await database.query<{ action: string; target_id: string }>(
      `select action, target_id from audit_events where action = 'platform.feedback_triaged'`,
    );
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0]?.target_id).toBe(created.body.id);
  });

  it('returns counts and honours the status filter', async () => {
    const reporter = await createUser();
    const staff = await createUser();
    await createPlatformStaff(staff, 'platform_admin');

    const first = await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set(as(reporter))
      .send({ category: 'bug', message: 'The first feedback item is broken.' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set(as(reporter))
      .send({ category: 'content', message: 'The second feedback item is a content note.' })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/platform/feedback/${first.body.id}`)
      .set(as(staff))
      .send({ status: 'resolved' })
      .expect(200);

    const resolved = await request(app.getHttpServer())
      .get('/api/v1/platform/feedback?status=resolved')
      .set(as(staff))
      .expect(200);

    expect(resolved.body.items).toHaveLength(1);
    expect(resolved.body.items[0].id).toBe(first.body.id);
    expect(resolved.body.counts).toMatchObject({ open: 1, resolved: 1 });

    const invalid = await request(app.getHttpServer())
      .get('/api/v1/platform/feedback?status=unknown')
      .set(as(staff))
      .expect(400);
    expect(invalid.body.error.code).toBe('FEEDBACK_FILTER_INVALID');
  });

  it('denies feedback triage to auditors and ordinary users', async () => {
    const reporter = await createUser();
    const auditor = await createUser();
    const outsider = await createUser();
    await createPlatformStaff(auditor, 'auditor');

    const created = await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set(as(reporter))
      .send({ category: 'performance', message: 'The search page feels slow on large Wikis.' })
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/v1/platform/feedback')
      .set(as(auditor))
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/platform/feedback/${created.body.id}`)
      .set(as(outsider))
      .send({ status: 'dismissed' })
      .expect(403);
  });

  it('returns 404 when triaging an unknown item', async () => {
    const staff = await createUser();
    await createPlatformStaff(staff, 'platform_admin');

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/platform/feedback/${randomUUID()}`)
      .set(as(staff))
      .send({ status: 'resolved' })
      .expect(404);

    expect(response.body.error.code).toBe('FEEDBACK_NOT_FOUND');
  });
});
