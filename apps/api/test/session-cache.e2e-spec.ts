import { randomUUID } from 'node:crypto';

import { UnauthorizedException, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { ApiEnv } from '@kuroha/contracts';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import type { AuthContext } from '../src/auth/auth.types';
import { SessionCacheService } from '../src/auth/session-cache.service';
import { SessionGuard } from '../src/auth/session.guard';
import { SessionRevocationService } from '../src/auth/session-revocation.service';
import type { DatabaseService } from '../src/database/database.service';
import { loadApiEnv } from '../src/env';
import { trustedTestDatabase } from './test-database';

const SESSION_ID = '11111111-1111-4111-8111-111111111111';
const COOKIE = 'better-auth.session_token=test-session-token';

function makeEnv(overrides: Partial<ApiEnv> = {}): ApiEnv {
  return {
    AUTH_INTERNAL_URL: 'http://web.test/api/auth',
    AUTH_SESSION_CACHE_TTL_SECONDS: 30,
    AUTH_SESSION_STALE_GRACE_SECONDS: 300,
    AUTH_SESSION_CACHE_MAX_ENTRIES: 2000,
    ...overrides,
  } as ApiEnv;
}

function makeAuth(): AuthContext {
  return {
    user: {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'user@example.test',
      displayName: 'Test User',
      locale: 'en',
      preferences: { theme: 'dark', reduceMotion: false },
      emailVerified: true,
      createdAt: new Date(0).toISOString(),
    },
    sessionId: SESSION_ID,
    sessionToken: 'test-session-token',
  };
}

function sessionResponse(expiresAt = Date.now() + 60 * 60 * 1000): Response {
  return new Response(
    JSON.stringify({
      user: {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Test User',
        email: 'user@example.test',
        emailVerified: true,
        locale: 'en',
        theme: 'dark',
        reduceMotion: false,
        createdAt: new Date(0).toISOString(),
      },
      session: {
        id: SESSION_ID,
        token: 'test-session-token',
        userId: '22222222-2222-4222-8222-222222222222',
        expiresAt: new Date(expiresAt).toISOString(),
        createdAt: new Date(0).toISOString(),
      },
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function requestWithCookie(cookie: string | null = COOKIE) {
  return { headers: cookie === null ? {} : { cookie } } as never;
}

function contextFor(request: unknown) {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

describe('SessionGuard cache and revocation', () => {
  let cache: SessionCacheService;
  let revocation: { isActive: jest.Mock<Promise<boolean>, [string]> };
  let guard: SessionGuard;
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    cache = new SessionCacheService(makeEnv());
    revocation = { isActive: jest.fn().mockResolvedValue(true) };
    guard = new SessionGuard(makeEnv(), cache, revocation as unknown as SessionRevocationService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('validates once and serves the cached session on the next request', async () => {
    fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(sessionResponse());
    const request = requestWithCookie();

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(cache.size).toBe(1);
    expect(revocation.isActive).toHaveBeenCalledWith(SESSION_ID);
  });

  it('forwards the session cookie to the request without caching it', async () => {
    fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(sessionResponse());
    const request = requestWithCookie();

    await guard.canActivate(contextFor(request));

    expect(request).toMatchObject({
      auth: {
        sessionId: SESSION_ID,
        sessionCreatedAt: new Date(0).toISOString(),
        cookie: COOKIE,
      },
    });
    expect(cache.get(cache.keyFor(COOKIE), Date.now())?.auth.cookie).toBeUndefined();
  });

  it('revalidates after the cache TTL', async () => {
    const now = 1_000_000;
    const clock = jest.spyOn(Date, 'now').mockReturnValue(now);
    fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => sessionResponse(now + 3_600_000));
    const request = requestWithCookie();

    await guard.canActivate(contextFor(request));
    clock.mockReturnValue(now + 31_000);
    await guard.canActivate(contextFor(request));

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects a cached session when the shared row is revoked', async () => {
    fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(sessionResponse());
    const request = requestWithCookie();

    await guard.canActivate(contextFor(request));
    revocation.isActive.mockResolvedValue(false);

    await expect(guard.canActivate(contextFor(request))).rejects.toMatchObject({
      response: { code: 'UNAUTHENTICATED' },
    });
    expect(cache.size).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('serves the cached session during a web outage inside the grace window', async () => {
    const now = 1_000_000;
    jest.spyOn(Date, 'now').mockReturnValue(now);
    fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(sessionResponse(now + 3_600_000));
    const request = requestWithCookie();

    await guard.canActivate(contextFor(request));
    jest.spyOn(Date, 'now').mockReturnValue(now + 60_000);
    fetchMock.mockRejectedValue(new Error('web unavailable'));

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request).toMatchObject({
      auth: { sessionId: SESSION_ID, sessionToken: 'test-session-token' },
    });
  });

  it('rejects after the grace window when the web app stays unavailable', async () => {
    const now = 1_000_000;
    jest.spyOn(Date, 'now').mockReturnValue(now);
    fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(sessionResponse(now + 3_600_000));
    const request = requestWithCookie();

    await guard.canActivate(contextFor(request));
    jest.spyOn(Date, 'now').mockReturnValue(now + 400_000);
    fetchMock.mockRejectedValue(new Error('web unavailable'));

    await expect(guard.canActivate(contextFor(request))).rejects.toMatchObject({
      response: { code: 'AUTH_UNAVAILABLE' },
    });
  });

  it('fails closed when the revocation check cannot reach the database', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(sessionResponse(3_600_000));
    const request = requestWithCookie();

    await guard.canActivate(contextFor(request));
    revocation.isActive.mockRejectedValue(new Error('database unavailable'));

    await expect(guard.canActivate(contextFor(request))).rejects.toMatchObject({
      response: { code: 'AUTH_UNAVAILABLE' },
    });
  });

  it('rejects a request without a session cookie', async () => {
    fetchMock = jest.spyOn(globalThis, 'fetch');

    await expect(guard.canActivate(contextFor(requestWithCookie(null)))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a malformed session payload', async () => {
    fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ user: null, session: null }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(guard.canActivate(contextFor(requestWithCookie()))).rejects.toMatchObject({
      response: { code: 'UNAUTHENTICATED' },
    });
    expect(cache.size).toBe(0);
  });

  it('evicts the oldest entry when the cache is full', () => {
    const bounded = new SessionCacheService(makeEnv({ AUTH_SESSION_CACHE_MAX_ENTRIES: 2 }));
    const auth = makeAuth();

    bounded.set('a', auth, Date.now() + 60_000);
    bounded.set('b', auth, Date.now() + 60_000);
    bounded.set('c', auth, Date.now() + 60_000);

    expect(bounded.size).toBe(2);
    expect(bounded.get('a')).toBeUndefined();
    expect(bounded.get('c')).toBeDefined();
  });
});

describe('Session cache coherence across instances', () => {
  let app: INestApplication;
  let database: DatabaseService;
  let env: ApiEnv;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    env = loadApiEnv();
    configureApp(app, env);
    await app.init();
    database = trustedTestDatabase(app);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await database.query('truncate table "user" restart identity cascade');
  });

  afterAll(async () => {
    await app.close();
  });

  async function createUser(): Promise<{ id: string; email: string }> {
    const id = randomUUID();
    const email = `coherence-${id}@example.test`;
    await database.query(
      `insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
       values ($1, $2, $3, true, now(), now())`,
      [id, 'Coherence User', email],
    );
    return { id, email };
  }

  async function createSession(userId: string): Promise<{ id: string; token: string }> {
    const id = randomUUID();
    const token = `coherence-${randomUUID()}`;
    await database.query(
      `insert into "session" (id, "expiresAt", token, "createdAt", "updatedAt", "userId")
       values ($1, now() + interval '1 hour', $2, now(), now(), $3)`,
      [id, token, userId],
    );
    return { id, token };
  }

  function sessionResponse(
    user: { id: string; email: string },
    session: { id: string; token: string },
  ): Response {
    return new Response(
      JSON.stringify({
        user: {
          id: user.id,
          name: 'Coherence User',
          email: user.email,
          emailVerified: true,
          locale: 'en',
          theme: 'dark',
          reduceMotion: false,
          createdAt: new Date(0).toISOString(),
        },
        session: {
          id: session.id,
          token: session.token,
          userId: user.id,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          createdAt: new Date(0).toISOString(),
        },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }

  function instance(cookie: string, instanceEnv: ApiEnv = env) {
    const cache = new SessionCacheService(instanceEnv);
    const revocation = new SessionRevocationService(database);
    const guard = new SessionGuard(instanceEnv, cache, revocation);
    const request = { headers: { cookie } } as never;
    return { cache, guard, request };
  }

  it('rejects a session revoked on another instance despite both caches', async () => {
    const user = await createUser();
    const session = await createSession(user.id);
    const cookie = 'better-auth.session_token=coherence-token';
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => sessionResponse(user, session));

    const first = instance(cookie);
    const second = instance(cookie);

    await expect(first.guard.canActivate(contextFor(first.request))).resolves.toBe(true);
    await expect(second.guard.canActivate(contextFor(second.request))).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(first.cache.size).toBe(1);
    expect(second.cache.size).toBe(1);

    await database.query('delete from "session" where id = $1', [session.id]);

    await expect(first.guard.canActivate(contextFor(first.request))).rejects.toMatchObject({
      response: { code: 'UNAUTHENTICATED' },
    });
    await expect(second.guard.canActivate(contextFor(second.request))).rejects.toMatchObject({
      response: { code: 'UNAUTHENTICATED' },
    });
    expect(first.cache.size).toBe(0);
    expect(second.cache.size).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not let the outage grace window override a revocation', async () => {
    const user = await createUser();
    const session = await createSession(user.id);
    const cookie = 'better-auth.session_token=coherence-grace';
    const offlineEnv: ApiEnv = { ...env, AUTH_SESSION_CACHE_TTL_SECONDS: 0 };
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => sessionResponse(user, session));

    const first = instance(cookie, offlineEnv);
    const second = instance(cookie, offlineEnv);

    await expect(first.guard.canActivate(contextFor(first.request))).resolves.toBe(true);
    await expect(second.guard.canActivate(contextFor(second.request))).resolves.toBe(true);
    expect(first.cache.size).toBe(1);
    expect(second.cache.size).toBe(1);

    fetchMock.mockRejectedValue(new TypeError('web app unavailable'));

    await expect(first.guard.canActivate(contextFor(first.request))).resolves.toBe(true);
    await expect(second.guard.canActivate(contextFor(second.request))).resolves.toBe(true);

    await database.query('delete from "session" where id = $1', [session.id]);

    await expect(first.guard.canActivate(contextFor(first.request))).rejects.toMatchObject({
      response: { code: 'UNAUTHENTICATED' },
    });
    await expect(second.guard.canActivate(contextFor(second.request))).rejects.toMatchObject({
      response: { code: 'UNAUTHENTICATED' },
    });
    expect(first.cache.size).toBe(0);
    expect(second.cache.size).toBe(0);
  });
});
