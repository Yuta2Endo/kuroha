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
import { loadApiEnv } from '../src/env';
import { trustedTestDatabase } from './test-database';

type TestUser = { id: string; email: string; name: string };

describe('Account security history (e2e)', () => {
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
    await database.query('truncate table audit_events, "user" restart identity cascade');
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

  async function recordEvent(
    userId: string,
    action: string,
    createdAt: string,
    metadata: Record<string, unknown> = {},
  ): Promise<void> {
    await database.query(
      `insert into audit_events
         (actor_user_id, wiki_id, action, target_type, target_id, reason, metadata_redacted, created_at)
       values ($1::uuid, null, $2, 'user', $1::text, null, $3::jsonb, $4)`,
      [userId, action, JSON.stringify(metadata), createdAt],
    );
  }

  it('returns only the current user’s auth events, newest first', async () => {
    const user = await createUser();
    const other = await createUser();

    await recordEvent(user.id, 'auth.mfa_enabled', '2026-12-05T10:00:00.000Z', {
      method: 'totp',
    });
    await recordEvent(user.id, 'auth.step_up', '2026-12-05T10:05:00.000Z', {
      method: 'totp',
    });
    await recordEvent(user.id, 'wiki.exported', '2026-12-05T10:06:00.000Z');
    await recordEvent(other.id, 'auth.passkey_added', '2026-12-05T10:07:00.000Z', {
      method: 'passkey',
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .set(as(user))
      .expect(200);

    expect(response.body.events).toHaveLength(2);
    expect(response.body.total).toBe(2);
    expect(response.body.events.map((event: { action: string }) => event.action)).toEqual([
      'auth.step_up',
      'auth.mfa_enabled',
    ]);
    expect(response.body.events[0]).toMatchObject({
      action: 'auth.step_up',
      metadataRedacted: { method: 'totp' },
      createdAt: '2026-12-05T10:05:00.000Z',
    });

    const otherResponse = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .set(as(other))
      .expect(200);

    expect(otherResponse.body.events.map((event: { action: string }) => event.action)).toEqual([
      'auth.passkey_added',
    ]);
    expect(otherResponse.body.total).toBe(1);
    expect(otherResponse.body.nextCursor).toBeNull();
  });

  it('paginates through auth events without duplicates', async () => {
    const user = await createUser();

    await recordEvent(user.id, 'auth.mfa_enabled', '2026-12-05T10:00:00.000Z');
    await recordEvent(user.id, 'auth.signed_in', '2026-12-05T10:05:00.000Z', {
      method: 'password',
    });
    await recordEvent(user.id, 'auth.session_ended', '2026-12-05T10:06:00.000Z');

    const firstPage = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ limit: 2 })
      .set(as(user))
      .expect(200);

    expect(firstPage.body.events.map((event: { action: string }) => event.action)).toEqual([
      'auth.session_ended',
      'auth.signed_in',
    ]);
    expect(typeof firstPage.body.nextCursor).toBe('string');
    expect(firstPage.body.total).toBe(3);

    const secondPage = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ limit: 2, cursor: firstPage.body.nextCursor })
      .set(as(user))
      .expect(200);

    expect(secondPage.body.events.map((event: { action: string }) => event.action)).toEqual([
      'auth.mfa_enabled',
    ]);
    expect(secondPage.body.total).toBe(3);
    expect(secondPage.body.nextCursor).toBeNull();
  });

  it('filters auth events by category', async () => {
    const user = await createUser();

    await recordEvent(user.id, 'auth.signed_in', '2026-12-05T10:00:00.000Z');
    await recordEvent(user.id, 'auth.session_ended', '2026-12-05T10:01:00.000Z');
    await recordEvent(user.id, 'auth.password_changed', '2026-12-05T10:02:00.000Z');
    await recordEvent(user.id, 'auth.password_reset', '2026-12-05T10:02:30.000Z');
    await recordEvent(user.id, 'auth.email_verified', '2026-12-05T10:02:45.000Z');
    await recordEvent(user.id, 'auth.mfa_enabled', '2026-12-05T10:03:00.000Z');
    await recordEvent(user.id, 'auth.passkey_added', '2026-12-05T10:04:00.000Z');
    await recordEvent(user.id, 'auth.step_up', '2026-12-05T10:05:00.000Z');
    await recordEvent(user.id, 'auth.unmapped', '2026-12-05T10:06:00.000Z');

    const expectations: [string, string[]][] = [
      ['sign-in', ['auth.signed_in']],
      ['session', ['auth.session_ended']],
      ['password', ['auth.password_reset', 'auth.password_changed']],
      ['email', ['auth.email_verified']],
      ['mfa', ['auth.mfa_enabled']],
      ['passkey', ['auth.passkey_added']],
      ['step-up', ['auth.step_up']],
      ['all', ['auth.unmapped', 'auth.step_up', 'auth.passkey_added', 'auth.mfa_enabled']],
    ];

    for (const [category, actions] of expectations) {
      const response = await request(app.getHttpServer())
        .get('/api/v1/auth/security-events')
        .query({ category, limit: 4 })
        .set(as(user))
        .expect(200);

      expect(response.body.events.map((event: { action: string }) => event.action)).toEqual(
        actions,
      );
      expect(response.body.total).toBe(category === 'all' ? 9 : actions.length);
    }

    await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ category: 'unknown' })
      .set(as(user))
      .expect(400);
  });

  it('filters auth events by date range', async () => {
    const user = await createUser();

    await recordEvent(user.id, 'auth.signed_in', '2026-12-05T09:59:00.000Z');
    await recordEvent(user.id, 'auth.password_changed', '2026-12-05T10:00:00.000Z');
    await recordEvent(user.id, 'auth.passkey_added', '2026-12-05T10:05:00.000Z');
    await recordEvent(user.id, 'auth.session_ended', '2026-12-05T10:06:00.000Z');

    const firstPage = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({
        from: '2026-12-05T10:00:00.000Z',
        to: '2026-12-05T10:06:00.000Z',
        limit: 1,
      })
      .set(as(user))
      .expect(200);

    expect(firstPage.body.events.map((event: { action: string }) => event.action)).toEqual([
      'auth.passkey_added',
    ]);
    expect(typeof firstPage.body.nextCursor).toBe('string');
    expect(firstPage.body.total).toBe(2);

    const secondPage = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({
        from: '2026-12-05T10:00:00.000Z',
        to: '2026-12-05T10:06:00.000Z',
        limit: 1,
        cursor: firstPage.body.nextCursor,
      })
      .set(as(user))
      .expect(200);

    expect(secondPage.body.events.map((event: { action: string }) => event.action)).toEqual([
      'auth.password_changed',
    ]);
    expect(secondPage.body.total).toBe(2);
    expect(secondPage.body.nextCursor).toBeNull();

    const fromOnly = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ from: '2026-12-05T10:05:00.000Z' })
      .set(as(user))
      .expect(200);

    expect(fromOnly.body.events.map((event: { action: string }) => event.action)).toEqual([
      'auth.session_ended',
      'auth.passkey_added',
    ]);
    expect(fromOnly.body.total).toBe(2);
  });

  it('rejects an invalid date range', async () => {
    const user = await createUser();

    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ from: '2026-12-05T10:06:00.000Z', to: '2026-12-05T10:00:00.000Z' })
      .set(as(user))
      .expect(400);

    expect(response.body.error.code).toBe('SECURITY_EVENT_RANGE_INVALID');

    await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ from: 'not-a-date' })
      .set(as(user))
      .expect(400);
  });

  it('binds the cursor to the current user and filters', async () => {
    const user = await createUser();
    const other = await createUser();

    await recordEvent(user.id, 'auth.signed_in', '2026-12-05T10:00:00.000Z');
    await recordEvent(user.id, 'auth.signed_in', '2026-12-05T10:01:00.000Z');
    await recordEvent(user.id, 'auth.password_changed', '2026-12-05T10:02:00.000Z');

    const firstPage = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ category: 'sign-in', limit: 1 })
      .set(as(user))
      .expect(200);

    const cursor = firstPage.body.nextCursor as string;
    expect(typeof cursor).toBe('string');
    expect(firstPage.body.total).toBe(2);

    const secondPage = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ category: 'sign-in', limit: 1, cursor })
      .set(as(user))
      .expect(200);

    expect(secondPage.body.events.map((event: { action: string }) => event.action)).toEqual([
      'auth.signed_in',
    ]);
    expect(secondPage.body.events[0].createdAt).toBe('2026-12-05T10:00:00.000Z');
    expect(secondPage.body.nextCursor).toBeNull();

    const wrongCategory = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ category: 'password', cursor })
      .set(as(user))
      .expect(400);

    expect(wrongCategory.body.error.code).toBe('SECURITY_EVENT_CURSOR_MISMATCH');

    const wrongRange = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ category: 'sign-in', from: '2026-12-05T10:00:30.000Z', cursor })
      .set(as(user))
      .expect(400);

    expect(wrongRange.body.error.code).toBe('SECURITY_EVENT_CURSOR_MISMATCH');

    const wrongUser = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ category: 'sign-in', cursor })
      .set(as(other))
      .expect(400);

    expect(wrongUser.body.error.code).toBe('SECURITY_EVENT_CURSOR_MISMATCH');

    const differentPageSize = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ category: 'sign-in', limit: 2, cursor })
      .set(as(user))
      .expect(200);

    expect(differentPageSize.body.events.map((event: { action: string }) => event.action)).toEqual([
      'auth.signed_in',
    ]);
  });

  it('rejects a cursor whose payload was changed', async () => {
    const user = await createUser();

    await recordEvent(user.id, 'auth.signed_in', '2026-12-05T10:00:00.000Z');
    await recordEvent(user.id, 'auth.signed_in', '2026-12-05T10:01:00.000Z');

    const firstPage = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ category: 'sign-in', limit: 1 })
      .set(as(user))
      .expect(200);

    const parts = Buffer.from(firstPage.body.nextCursor as string, 'base64url')
      .toString('utf8')
      .split('|');
    const id = parts[2] ?? '';
    parts[2] = `${id.slice(0, -1)}${id.endsWith('0') ? '1' : '0'}`;
    const tampered = Buffer.from(parts.join('|'), 'utf8').toString('base64url');

    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ category: 'sign-in', cursor: tampered })
      .set(as(user))
      .expect(400);

    expect(response.body.error.code).toBe('SECURITY_EVENT_CURSOR_INVALID');
  });

  it('rejects an invalid cursor', async () => {
    const user = await createUser();

    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .query({ cursor: 'not-a-cursor' })
      .set(as(user))
      .expect(400);

    expect(response.body.error.code).toBe('SECURITY_EVENT_CURSOR_INVALID');
  });

  it('returns an empty list when no auth events exist', async () => {
    const user = await createUser();

    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/security-events')
      .set(as(user))
      .expect(200);

    expect(response.body).toEqual({ events: [], nextCursor: null, total: 0 });
  });

  it('requires an authenticated session', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/security-events').expect(401);
  });
});
