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

describe('Two-factor enforcement (e2e)', () => {
  let app: INestApplication;
  let database: DatabaseService;

  beforeAll(async () => {
    process.env.REQUIRE_PLATFORM_MFA = 'true';
    process.env.REQUIRE_WIKI_OWNER_MFA = 'true';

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
      `truncate table platform_access_reviews, support_access_grants, platform_staff,
       feature_flag_overrides, feature_flags, notifications, notification_preferences,
       moderation_actions, content_reports, discussion_posts, discussion_threads,
       wiki_community_settings, search_documents, media_assets, page_tags, page_categories,
       wiki_tags, wiki_categories, page_revisions, pages, wiki_themes, audit_events,
       wiki_role_assignments, wiki_memberships, wiki_domains, wikis, "user"
       restart identity cascade`,
    );
    await database.query(
      `insert into feature_flags (key, name, description, enabled, rollout_percentage, is_public)
       values (
         'community.talk_pages',
         'Community talk pages',
         'Kill switch for public talk pages and discussion write APIs.',
         true, 100, true
       )`,
    );
    await database.query(
      `update audit_chain_state set last_sequence = 0, last_hash = repeat('0', 64) where id = true`,
    );
  });

  afterAll(async () => {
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

  function as(user: TestUser) {
    return { 'x-test-user': user.id };
  }

  async function enableMfa(user: TestUser) {
    await database.query(`update "user" set "twoFactorEnabled" = true where id = $1`, [user.id]);
  }

  it('blocks platform administration until two-factor is enabled', async () => {
    const admin = await createUser();
    await database.query(
      `insert into platform_staff (user_id, role, status) values ($1, 'platform_admin', 'active')`,
      [admin.id],
    );

    const denied = await request(app.getHttpServer())
      .get('/api/v1/platform/overview')
      .set(as(admin))
      .expect(403);
    expect(denied.body.error.code).toBe('PLATFORM_MFA_REQUIRED');

    await enableMfa(admin);

    await request(app.getHttpServer()).get('/api/v1/platform/overview').set(as(admin)).expect(200);
  });

  it('blocks Wiki administration by an owner until two-factor is enabled', async () => {
    const owner = await createUser();

    const created = await request(app.getHttpServer())
      .post('/api/v1/wikis')
      .set(as(owner))
      .send({ slug: `mfa-${Date.now().toString(36)}`, name: 'MFA Wiki' })
      .expect(201);
    const wiki = created.body as { id: string; slug: string };

    const denied = await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}`)
      .set(as(owner))
      .send({ visibility: 'public' })
      .expect(403);
    expect(denied.body.error.code).toBe('WIKI_MFA_REQUIRED');

    await enableMfa(owner);

    await request(app.getHttpServer())
      .patch(`/api/v1/wikis/${wiki.id}`)
      .set(as(owner))
      .send({ visibility: 'public' })
      .expect(200);
  });

  it('does not block a non-privileged editorial action for a member', async () => {
    const owner = await createUser();
    const editor = await createUser();
    await enableMfa(owner);

    const created = await request(app.getHttpServer())
      .post('/api/v1/wikis')
      .set(as(owner))
      .send({ slug: `mfa-editor-${Date.now().toString(36)}`, name: 'Editor Wiki' })
      .expect(201);
    const wiki = created.body as { id: string; slug: string };

    await database.query(
      `insert into wiki_memberships (wiki_id, user_id, status) values ($1, $2, 'active')`,
      [wiki.id, editor.id],
    );
    await database.query(
      `insert into wiki_role_assignments (wiki_id, user_id, role) values ($1, $2, 'editor')`,
      [wiki.id, editor.id],
    );

    await request(app.getHttpServer())
      .post(`/api/v1/wikis/${wiki.id}/pages`)
      .set(as(editor))
      .send({ slug: 'first-page', title: 'First page', content: '# First page' })
      .expect(201);
  });
});
