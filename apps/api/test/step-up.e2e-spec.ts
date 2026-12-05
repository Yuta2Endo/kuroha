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
            sessionId:
              (req.headers['x-test-session'] as string | undefined) ?? `test-session-${userId}`,
            sessionToken: 'test-session-token',
            sessionCreatedAt: new Date().toISOString(),
            cookie: req.headers['x-test-cookie'] === 'omit' ? undefined : 'test-cookie',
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
      `truncate table step_up_passkey_challenges, step_up_grants, platform_access_reviews, support_access_grants,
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

  afterEach(() => {
    jest.restoreAllMocks();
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

  async function createPasskey(user: TestUser, credentialID: string): Promise<void> {
    await database.query(
      `insert into "passkey"
         (id, name, "publicKey", "userId", "credentialID", "counter", "deviceType", "backedUp", transports)
       values ($1, 'Test passkey', 'AAAA', $2, $3, 0, 'singleDevice', false, 'internal')`,
      [randomUUID(), user.id, credentialID],
    );
  }

  async function insertChallenge(
    userId: string,
    sessionId: string,
    challenge: string,
    expiresAt = "now() + interval '5 minutes'",
    scope = 'platform:flags_manage',
  ): Promise<void> {
    await database.query(
      `insert into step_up_passkey_challenges (user_id, session_id, challenge, scope, expires_at)
       values ($1, $2, $3, $4, ${expiresAt})`,
      [userId, sessionId, challenge, scope],
    );
  }

  function as(user: TestUser) {
    return { 'x-test-user': user.id };
  }

  function asWithoutCookie(user: TestUser) {
    return { 'x-test-user': user.id, 'x-test-cookie': 'omit' };
  }

  function asSession(user: TestUser, sessionId: string) {
    return { 'x-test-user': user.id, 'x-test-session': sessionId };
  }

  function assertionFor(
    challenge: string,
    credentialId = 'test-credential',
  ): Record<string, unknown> {
    return {
      id: credentialId,
      rawId: credentialId,
      type: 'public-key',
      response: {
        clientDataJSON: Buffer.from(
          JSON.stringify({
            type: 'webauthn.get',
            challenge,
            origin: 'http://localhost:3000',
            crossOrigin: false,
          }),
        ).toString('base64url'),
        authenticatorData: '',
        signature: '',
      },
    };
  }

  async function stepUpAuditCount(userId: string, action: string): Promise<number> {
    const result = await database.query<{ count: string }>(
      `select count(*)::text as count
         from audit_events
        where actor_user_id = $1 and action = $2`,
      [userId, action],
    );
    return Number(result.rows[0]?.count ?? 0);
  }

  function mockTotpResponse(
    status: number,
    body: unknown,
    ok = status < 400,
    headers: Record<string, string> = {},
  ): void {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok,
      status,
      headers: new Headers(headers),
      json: async () => body,
    } as unknown as Response);
  }

  async function lastAuditMethod(userId: string): Promise<unknown> {
    const result = await database.query<{ metadata_redacted: unknown }>(
      `select metadata_redacted
         from audit_events
        where actor_user_id = $1 and action = 'auth.step_up'
        order by created_at desc
        limit 1`,
      [userId],
    );
    return result.rows[0]?.metadata_redacted;
  }

  it('reports the confirmation methods available to the account', async () => {
    const passwordUser = await createUser();
    await createPassword(passwordUser);

    const passwordOnly = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up/methods')
      .set(as(passwordUser))
      .expect(200);
    expect(passwordOnly.body).toEqual({ methods: ['password'] });

    const totpUser = await createUser();
    await createPassword(totpUser);
    await database.query(`update "user" set "twoFactorEnabled" = true where id = $1`, [
      totpUser.id,
    ]);

    const withTotp = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up/methods')
      .set(as(totpUser))
      .expect(200);
    expect(withTotp.body).toEqual({ methods: ['password', 'totp'] });

    const passkeyUser = await createUser();
    await createPassword(passkeyUser);
    await createPasskey(passkeyUser, 'methods-passkey');

    const withPasskey = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up/methods')
      .set(as(passkeyUser))
      .expect(200);
    expect(withPasskey.body).toEqual({ methods: ['password', 'passkey'] });

    const passkeyOnlyUser = await createUser();
    await createPasskey(passkeyOnlyUser, 'methods-passkey-only');

    const passkeyOnly = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up/methods')
      .set(as(passkeyOnlyUser))
      .expect(200);
    expect(passkeyOnly.body).toEqual({ methods: ['passkey'] });

    const noMethodsUser = await createUser();

    const noMethods = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up/methods')
      .set(as(noMethodsUser))
      .expect(200);
    expect(noMethods.body).toEqual({ methods: [] });
  });

  it('requires authentication to list confirmation methods', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/step-up/methods').expect(401);
  });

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
    expect(denied.body.error.scope).toBe('platform:flags_manage');

    const status = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up')
      .set(as(admin))
      .expect(200);
    expect(status.body).toEqual({ active: false, expiresAt: null, scopes: [] });

    const wrong = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(admin))
      .send({ password: 'NotThePassword!2026', scope: 'platform:flags_manage' })
      .expect(401);
    expect(wrong.body.error.code).toBe('STEP_UP_INVALID_CREDENTIALS');

    const confirmed = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(admin))
      .send({ password: PASSWORD, scope: 'platform:flags_manage' })
      .expect(201);
    expect(confirmed.body.active).toBe(true);
    expect(confirmed.body.scopes).toEqual(['platform:flags_manage']);
    expect(await lastAuditMethod(admin.id)).toEqual({
      method: 'password',
      scope: 'platform:flags_manage',
    });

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

  it('binds a scoped grant to the confirmed permission', async () => {
    const admin = await createUser();
    await createPassword(admin);
    await database.query(
      `insert into platform_staff (user_id, role, status) values ($1, 'platform_admin', 'active')`,
      [admin.id],
    );

    const confirmed = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(admin))
      .send({ password: PASSWORD, scope: 'platform:flags_manage' })
      .expect(201);
    expect(confirmed.body.active).toBe(true);
    expect(confirmed.body.scopes).toEqual(['platform:flags_manage']);
    expect(await lastAuditMethod(admin.id)).toEqual({
      method: 'password',
      scope: 'platform:flags_manage',
    });

    const status = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up')
      .set(as(admin))
      .expect(200);
    expect(status.body.scopes).toEqual(['platform:flags_manage']);

    await request(app.getHttpServer())
      .patch('/api/v1/platform/feature-flags/stepup.test')
      .set(as(admin))
      .send({ enabled: false })
      .expect(200);

    const wrongScope = await request(app.getHttpServer())
      .post('/api/v1/platform/staff')
      .set(as(admin))
      .send({})
      .expect(403);
    expect(wrongScope.body.error.code).toBe('STEP_UP_REQUIRED');
    expect(wrongScope.body.error.scope).toBe('platform:staff_manage');

    const second = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(admin))
      .send({ password: PASSWORD, scope: 'platform:staff_manage' })
      .expect(201);
    expect(second.body.scopes).toEqual(['platform:flags_manage', 'platform:staff_manage']);

    const rows = await database.query<{ count: string }>(
      `select count(*)::text as count from step_up_grants where user_id = $1`,
      [admin.id],
    );
    expect(rows.rows[0]?.count).toBe('2');
  });

  it('rejects an unknown step-up scope', async () => {
    const user = await createUser();
    await createPassword(user);

    const rejected = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ password: PASSWORD, scope: 'not:a:scope' })
      .expect(400);
    expect(rejected.body.error.code).toBe('STEP_UP_SCOPE_INVALID');
  });

  it('locks an active grant and audits the revocation', async () => {
    const admin = await createUser();
    await createPassword(admin);
    await database.query(
      `insert into platform_staff (user_id, role, status) values ($1, 'platform_admin', 'active')`,
      [admin.id],
    );

    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(admin))
      .send({ password: PASSWORD, scope: 'platform:flags_manage' })
      .expect(201);

    const revoked = await request(app.getHttpServer())
      .delete('/api/v1/auth/step-up')
      .set(as(admin))
      .expect(200);
    expect(revoked.body).toEqual({ active: false, expiresAt: null, scopes: [] });
    expect(await stepUpAuditCount(admin.id, 'auth.step_up_revoked')).toBe(1);

    const denied = await request(app.getHttpServer())
      .patch('/api/v1/platform/feature-flags/stepup.test')
      .set(as(admin))
      .send({ enabled: false })
      .expect(403);
    expect(denied.body.error.code).toBe('STEP_UP_REQUIRED');
  });

  it('does not audit a revocation when no grant exists', async () => {
    const user = await createUser();

    const revoked = await request(app.getHttpServer())
      .delete('/api/v1/auth/step-up')
      .set(as(user))
      .expect(200);
    expect(revoked.body).toEqual({ active: false, expiresAt: null, scopes: [] });
    expect(await stepUpAuditCount(user.id, 'auth.step_up_revoked')).toBe(0);
  });

  it('revokes only the current session grant', async () => {
    const user = await createUser();
    await createPassword(user);
    const sessionA = 'session-a';
    const sessionB = 'session-b';

    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(asSession(user, sessionA))
      .send({ password: PASSWORD, scope: 'platform:flags_manage' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(asSession(user, sessionB))
      .send({ password: PASSWORD, scope: 'platform:flags_manage' })
      .expect(201);

    await request(app.getHttpServer())
      .delete('/api/v1/auth/step-up')
      .set(asSession(user, sessionA))
      .expect(200);

    const locked = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up')
      .set(asSession(user, sessionA))
      .expect(200);
    expect(locked.body.active).toBe(false);

    const stillActive = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up')
      .set(asSession(user, sessionB))
      .expect(200);
    expect(stillActive.body.active).toBe(true);
  });

  it('deletes in-flight passkey challenges when locking a session', async () => {
    const user = await createUser();
    await createPasskey(user, 'test-credential');

    const first = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/options')
      .set(asSession(user, 'lock-session-a'))
      .send({ scope: 'platform:flags_manage' })
      .expect(200);
    const second = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/options')
      .set(asSession(user, 'lock-session-b'))
      .send({ scope: 'page:publish' })
      .expect(200);

    await request(app.getHttpServer())
      .delete('/api/v1/auth/step-up')
      .set(asSession(user, 'lock-session-a'))
      .expect(200);

    const remaining = await database.query<{ session_id: string; challenge: string }>(
      `select session_id, challenge
         from step_up_passkey_challenges
        where user_id = $1
        order by session_id`,
      [user.id],
    );
    expect(remaining.rows).toEqual([
      { session_id: 'lock-session-b', challenge: second.body.challenge },
    ]);

    const rejected = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/verify')
      .set(asSession(user, 'lock-session-a'))
      .send({ response: assertionFor(first.body.challenge) })
      .expect(400);
    expect(rejected.body.error.code).toBe('STEP_UP_PASSKEY_CHALLENGE_INVALID');
    expect(await stepUpAuditCount(user.id, 'auth.step_up')).toBe(0);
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
    expect(denied.body.error.scope).toBe('wiki:update');

    await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(owner))
      .send({ password: PASSWORD, scope: 'wiki:update' })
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
      .send({ password: PASSWORD, scope: 'platform:flags_manage' })
      .expect(400);
    expect(response.body.error.code).toBe('STEP_UP_UNAVAILABLE');
  });

  it('confirms with an authenticator code and records the method', async () => {
    const user = await createUser();
    await database.query(
      `insert into platform_staff (user_id, role, status) values ($1, 'platform_admin', 'active')`,
      [user.id],
    );
    mockTotpResponse(200, { token: 'test-session-token' });

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ code: '123456', scope: 'platform:flags_manage' })
      .expect(201);

    expect(response.body.active).toBe(true);
    expect(await lastAuditMethod(user.id)).toEqual({
      method: 'totp',
      scope: 'platform:flags_manage',
    });

    const fetchMock = globalThis.fetch as unknown as jest.Mock;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/two-factor\/verify-totp$/);
    expect(options.method).toBe('POST');
    expect(options.headers).toEqual(
      expect.objectContaining({
        accept: 'application/json',
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        cookie: 'test-cookie',
      }),
    );
    expect(options.body).toBe(JSON.stringify({ code: '123456' }));
  });

  it('rejects an incorrect authenticator code', async () => {
    const user = await createUser();
    mockTotpResponse(401, { code: 'INVALID_CODE' }, false);

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ code: '654321', scope: 'platform:flags_manage' })
      .expect(401);
    expect(response.body.error.code).toBe('STEP_UP_INVALID_CODE');
  });

  it('reports accounts that have not enabled authenticator confirmation', async () => {
    const user = await createUser();
    mockTotpResponse(400, { code: 'TOTP_NOT_ENABLED' }, false);

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ code: '123456', scope: 'platform:flags_manage' })
      .expect(400);
    expect(response.body.error.code).toBe('STEP_UP_TOTP_UNAVAILABLE');
  });

  it('maps authenticator lockout to a rate-limit response', async () => {
    const user = await createUser();
    mockTotpResponse(429, { code: 'ACCOUNT_TEMPORARILY_LOCKED' }, false);

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ code: '123456', scope: 'platform:flags_manage' })
      .expect(429);
    expect(response.body.error.code).toBe('STEP_UP_TOTP_LOCKED');
  });

  it('reports an upstream authenticator rate limit with its retry window', async () => {
    const user = await createUser();
    mockTotpResponse(429, { message: 'Too many requests. Please try again later.' }, false, {
      'retry-after': '45',
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ code: '123456', scope: 'platform:flags_manage' })
      .expect(429);

    expect(response.body.error.code).toBe('STEP_UP_RATE_LIMITED');
    expect(response.body.error.retryAfterSeconds).toBe(45);
    expect(response.headers['retry-after']).toBe('45');
    expect(await stepUpAuditCount(user.id, 'auth.step_up')).toBe(0);
  });

  it('reports the local confirmation limit with its retry window', async () => {
    const user = await createUser();
    await createPassword(user);
    await database.query(
      `insert into auth_rate_limits (rate_key, window_start, count)
       values ($1, now(), 10)`,
      [`step-up:${user.id}`],
    );

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ password: PASSWORD, scope: 'platform:flags_manage' })
      .expect(429);

    const retryAfterSeconds = response.body.error.retryAfterSeconds as number;
    expect(response.body.error.code).toBe('STEP_UP_RATE_LIMITED');
    expect(retryAfterSeconds).toBeGreaterThan(0);
    expect(retryAfterSeconds).toBeLessThanOrEqual(900);
    expect(response.headers['retry-after']).toBe(String(retryAfterSeconds));
    expect(await stepUpAuditCount(user.id, 'auth.step_up')).toBe(0);
  });

  it('reports authenticator verification outages without granting access', async () => {
    const user = await createUser();
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('connect ECONNREFUSED'));

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ code: '123456', scope: 'platform:flags_manage' })
      .expect(503);
    expect(response.body.error.code).toBe('STEP_UP_UNAVAILABLE');

    const status = await request(app.getHttpServer())
      .get('/api/v1/auth/step-up')
      .set(as(user))
      .expect(200);
    expect(status.body.active).toBe(false);
  });

  it('requires a session cookie to confirm an authenticator code', async () => {
    const user = await createUser();
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(asWithoutCookie(user))
      .send({ code: '123456', scope: 'platform:flags_manage' })
      .expect(400);
    expect(response.body.error.code).toBe('STEP_UP_UNAVAILABLE');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports when no passkey is registered', async () => {
    const user = await createUser();

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/options')
      .set(as(user))
      .send({ scope: 'platform:flags_manage' })
      .expect(400);
    expect(response.body.error.code).toBe('STEP_UP_PASSKEY_UNAVAILABLE');
  });

  it('returns authentication options bound to the session and a registered passkey', async () => {
    const user = await createUser();
    await createPasskey(user, 'test-credential');

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/options')
      .set(asSession(user, 'passkey-session'))
      .send({ scope: 'platform:flags_manage' })
      .expect(200);

    expect(response.body.rpId).toBe('localhost');
    expect(response.body.userVerification).toBe('required');
    expect(response.body.allowCredentials).toEqual([
      expect.objectContaining({ id: 'test-credential', type: 'public-key' }),
    ]);
    expect(typeof response.body.challenge).toBe('string');

    const stored = await database.query<{ challenge: string; scope: string }>(
      `select challenge, scope
         from step_up_passkey_challenges
        where user_id = $1 and session_id = 'passkey-session'`,
      [user.id],
    );
    expect(stored.rows[0]?.challenge).toBe(response.body.challenge);
    expect(stored.rows[0]?.scope).toBe('platform:flags_manage');
  });

  it('rejects passkey verification without an unexpired challenge', async () => {
    const user = await createUser();
    await createPasskey(user, 'test-credential');

    const missing = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/verify')
      .set(as(user))
      .send({ response: { id: 'test-credential' } })
      .expect(400);
    expect(missing.body.error.code).toBe('STEP_UP_PASSKEY_CHALLENGE_INVALID');

    await insertChallenge(
      user.id,
      `test-session-${user.id}`,
      'expired',
      "now() - interval '1 second'",
    );
    const expired = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/verify')
      .set(as(user))
      .send({ response: { id: 'test-credential' } })
      .expect(400);
    expect(expired.body.error.code).toBe('STEP_UP_PASSKEY_CHALLENGE_INVALID');
  });

  it('rejects a malformed passkey assertion and consumes the challenge', async () => {
    const user = await createUser();
    await createPasskey(user, 'test-credential');
    await insertChallenge(user.id, `test-session-${user.id}`, 'test-challenge');

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/verify')
      .set(as(user))
      .send({ response: assertionFor('test-challenge') })
      .expect(401);
    expect(response.body.error.code).toBe('STEP_UP_PASSKEY_INVALID');

    const remaining = await database.query<{ count: string }>(
      'select count(*)::text as count from step_up_passkey_challenges where user_id = $1',
      [user.id],
    );
    expect(remaining.rows[0]?.count).toBe('0');
    expect(await stepUpAuditCount(user.id, 'auth.step_up')).toBe(0);
  });

  it('rejects a passkey registered to another account', async () => {
    const user = await createUser();
    const other = await createUser();
    await createPasskey(other, 'other-credential');
    await insertChallenge(user.id, `test-session-${user.id}`, 'test-challenge');

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/verify')
      .set(as(user))
      .send({ response: assertionFor('test-challenge', 'other-credential') })
      .expect(401);
    expect(response.body.error.code).toBe('STEP_UP_PASSKEY_INVALID');
  });

  it('keeps several in-flight passkey challenges for one session', async () => {
    const user = await createUser();
    await createPasskey(user, 'test-credential');

    const first = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/options')
      .set(asSession(user, 'multi-session'))
      .send({ scope: 'platform:flags_manage' })
      .expect(200);

    const second = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/options')
      .set(asSession(user, 'multi-session'))
      .send({ scope: 'platform:audit_read' })
      .expect(200);

    expect(second.body.challenge).not.toBe(first.body.challenge);

    const stored = await database.query<{ challenge: string; scope: string }>(
      `select challenge, scope
         from step_up_passkey_challenges
        where user_id = $1 and session_id = 'multi-session'
        order by challenge`,
      [user.id],
    );

    expect(stored.rows).toHaveLength(2);
    expect(stored.rows.map((row) => row.challenge).sort()).toEqual(
      [first.body.challenge, second.body.challenge].sort(),
    );
    expect(stored.rows.map((row) => row.scope).sort()).toEqual([
      'platform:audit_read',
      'platform:flags_manage',
    ]);
  });

  it('consumes only the challenge named by the assertion', async () => {
    const user = await createUser();
    const sessionId = `test-session-${user.id}`;
    await createPasskey(user, 'test-credential');
    await insertChallenge(user.id, sessionId, 'challenge-a');
    await insertChallenge(
      user.id,
      sessionId,
      'challenge-b',
      "now() + interval '5 minutes'",
      'page:publish',
    );

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/verify')
      .set(asSession(user, sessionId))
      .send({ response: assertionFor('challenge-a') })
      .expect(401);
    expect(response.body.error.code).toBe('STEP_UP_PASSKEY_INVALID');

    const remaining = await database.query<{ challenge: string; scope: string }>(
      `select challenge, scope
         from step_up_passkey_challenges
        where user_id = $1 and session_id = $2`,
      [user.id, sessionId],
    );
    expect(remaining.rows).toEqual([{ challenge: 'challenge-b', scope: 'page:publish' }]);
    expect(await stepUpAuditCount(user.id, 'auth.step_up')).toBe(0);
  });

  it('caps the number of in-flight passkey challenges per session', async () => {
    const user = await createUser();
    await createPasskey(user, 'test-credential');

    for (let index = 0; index < 7; index += 1) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/step-up/passkey/options')
        .set(asSession(user, 'capped-session'))
        .send({ scope: 'platform:flags_manage' })
        .expect(200);
    }

    const stored = await database.query<{ count: string }>(
      `select count(*)::text as count
         from step_up_passkey_challenges
        where user_id = $1 and session_id = 'capped-session'`,
      [user.id],
    );
    expect(stored.rows[0]?.count).toBe('5');
  });

  it('requires exactly one confirmation method', async () => {
    const user = await createUser();
    await createPassword(user);

    const both = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ password: PASSWORD, code: '123456', scope: 'platform:flags_manage' })
      .expect(400);
    expect(both.body.error.code).toBe('STEP_UP_METHOD_REQUIRED');

    const neither = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({})
      .expect(400);
    expect(neither.body.error.code).toBe('VALIDATION_ERROR');

    const malformed = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ code: '12ab', scope: 'platform:flags_manage' })
      .expect(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires an explicit scope for a confirmation', async () => {
    const user = await createUser();
    await createPassword(user);

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up')
      .set(as(user))
      .send({ password: PASSWORD })
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');

    const rows = await database.query<{ count: string }>(
      'select count(*)::text as count from step_up_grants where user_id = $1',
      [user.id],
    );
    expect(rows.rows[0]?.count).toBe('0');
    expect(await stepUpAuditCount(user.id, 'auth.step_up')).toBe(0);
  });

  it('requires an explicit scope for passkey options', async () => {
    const user = await createUser();
    await createPasskey(user, 'test-credential');

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/step-up/passkey/options')
      .set(as(user))
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');

    const stored = await database.query<{ count: string }>(
      'select count(*)::text as count from step_up_passkey_challenges where user_id = $1',
      [user.id],
    );
    expect(stored.rows[0]?.count).toBe('0');
  });
});
