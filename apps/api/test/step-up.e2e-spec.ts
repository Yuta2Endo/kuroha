import { randomUUID } from 'node:crypto';

import { hash } from '@node-rs/argon2';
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

const PASSWORD = 'StepUpPassword!2026';
const ARGON_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  outputLen: 32,
  parallelism: 1,
};

describe('Step-up confirmation (e2e)', () => {
  let app: INestApplication;
  let database: DatabaseService;

  beforeAll(async () => {
    process.env.REQUIRE_PLATFORM_STEP_UP = 'true';
    process.env.REQUIRE_WIKI_STEP_UP = 'true';
    process.env.REQUIRE_PLATFORM_MFA = 'false';
    process.env.REQUIRE_WIKI_OWNER_MFA = 'false';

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
            sessionId: `test-session-${userId}`,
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
      `truncate table step_up_grants, platform_access_reviews, support_access_grants,
       platform_staff, feature_flag_overrides, feature_flags, notifications,
       notification_preferences, moderation_actions, content_reports, discussion_posts,
       discussion_threads, wiki_community_settings, search_documents, media_assets,
       page_tags, page_categories, wiki_tags, wiki_categories, page_revisions, pages,
       wiki_themes, audit_events, wiki_role_assignments, wiki_memberships, wiki_domains,
       wikis, "user" restart identity cascade`,
    );
    await database.query(
      `insert into feature_flags (key, name, description, enabled, rollout_percentage, is_public)
       values ('stepup.test', 'Step-up test flag', 'Test flag', true, 100, false)`,
    );
    await database.query(
      `update audit_chain_state set last_sequence = 0, last_hash = repeat('0', 64) where id = true`,
    );
  });

  afterAll(async () => {
    delete process.env.REQUIRE_PLATFORM_STEP_UP;
    delete process.env.REQUIRE_WIKI_STEP_UP;
    delete process.env.REQUIRE_PLATFORM_MFA;
    delete process.env.REQUIRE_WIKI_OWNER_MFA;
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

  async function createPassword(user: TestUser): Promise<void> {
    const passwordHash = await hash(PASSWORD, ARGON_OPTIONS);
    await database.query(
      `insert into account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
       values ($1, $2, 'credential', $3, $4, now(), now())`,
      [randomUUID(), user.id, user.id, passwordHash],
    );
  }

  function as(user: TestUser) {
    return { 'x-test-user': user.id };
  }

  it('requires a grant for platform mutations but not for reads', async () => {
    const admin = await createUser();
    await createPassword(admin);
    await database.query(
      `insert into platform_staff (user_id, role, status) values ($1, 'platform_admin', 'active')`,
      [admin.id],
    );

    await request(app.getHttpServer()).get('/api/v1/platform/overview').set(as(admin)).expect(200);

    const denied = await request(app.getHttpServer())
      .patch('/api/v1/platform/feature-flags/stepup.test')
      .set(as(admin))
      .send({ enabled: false })
      .expect(403);
    expect(denied.body.error.code).toBe('STEP_UP_REQUIRED');

    const status = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up')
      .set(as(admin))
      .expect(200);
    expect(status.body).toEqual({ active: false, expiresAt: null });

    const wrong = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(admin))
      .send({ password: 'NotThePassword!2026' })
      .expect(401);
    expect(wrong.body.error.code).toBe('STEP_UP_INVALID_CREDENTIALS');

    const confirmed = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(admin))
      .send({ password: PASSWORD })
      .expect(201);
    expect(confirmed.body.active).toBe(true);

    await request(app.getHttpServer())
      .patch('/api/v1/platform/feature-flags/stepup.test')
      .set(as(admin))
      .send({ enabled: false })
      .expect(200);

    const active = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up')
      .set(as(admin))
      .expect(200);
    expect(active.body.active).toBe(true);
  });

  it('requires a grant for privileged Wiki mutations', async () => {
    const owner = await createUser();
    await createPassword(owner);

    const created = await request(app.getHttpServer())
      .post('/api/v1/wikis')
      .set(as(owner))
      .send({ slug: `stepup-${Date.now().toString(36)}`, name: 'Step-up Wiki' })
      .expect(201);
    const wiki = created.body as { id: string };

    const denied = await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}`)
      .set(as(owner))
      .send({ visibility: 'public' })
      .expect(403);
    expect(denied.body.error.code).toBe('STEP_UP_REQUIRED');

    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(owner))
      .send({ password: PASSWORD })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}`)
      .set(as(owner))
      .send({ visibility: 'public' })
      .expect(200);
  });

  it('rejects confirmation for accounts without a password', async () => {
    const user = await createUser();
    await database.query(
      `insert into platform_staff (user_id, role, status) values ($1, 'platform_admin', 'active')`,
      [user.id],
    );

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ password: PASSWORD })
      .expect(400);
    expect(response.body.error.code).toBe('STEP_UP_UNAVAILABLE');
  });
});
