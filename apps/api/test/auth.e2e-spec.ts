import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { loadApiEnv } from '../src/env';
import { DatabaseService } from '../src/database/database.service';

jest.setTimeout(30_000);

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'CorrectHorseBattery1';

type Agent = ReturnType<typeof request.agent>;

async function registerUser(
  agent: Agent,
  email: string,
  displayName = 'Test User',
  password = PASSWORD,
): Promise<string> {
  await agent.get('/api/v1/auth/csrf').expect(200);

  const response = await agent
    .post('/api/v1/auth/register')
    .set('Origin', ORIGIN)
    .send({ email, password, displayName })
    .expect(202);

  expect(response.body.message).toBeTruthy();
  const token = response.body.devVerificationToken as string | undefined;
  expect(token).toBeTruthy();

  return token as string;
}

async function loginExisting(
  agent: Agent,
  email: string,
  password = PASSWORD,
): Promise<{
  csrfToken: string;
  user: { id: string; displayName: string };
  response: request.Response;
}> {
  await agent.get('/api/v1/auth/csrf').expect(200);

  const response = await agent
    .post('/api/v1/auth/login')
    .set('Origin', ORIGIN)
    .send({ email, password })
    .expect(200);

  return {
    csrfToken: response.body.csrfToken as string,
    user: response.body.user as { id: string; displayName: string },
    response,
  };
}

async function verifyAndLogin(
  agent: Agent,
  email: string,
  password = PASSWORD,
): Promise<{ csrfToken: string; user: { id: string; displayName: string } }> {
  const verificationToken = await registerUser(agent, email);

  await agent
    .post('/api/v1/auth/verify-email')
    .set('Origin', ORIGIN)
    .send({ token: verificationToken })
    .expect(200);

  const login = await loginExisting(agent, email, password);
  return { csrfToken: login.csrfToken, user: login.user };
}

function cookieFromResponse(response: { headers: Record<string, unknown> }, name: string): string {
  const cookies = response.headers['set-cookie'] as string[] | undefined;
  const cookie = cookies?.find((value) => value.startsWith(`${name}=`));
  expect(cookie).toBeTruthy();
  return decodeURIComponent((cookie as string).split(';')[0]?.split('=')[1] as string);
}

function sessionCookie(response: { headers: Record<string, unknown> }): string {
  const cookies = response.headers['set-cookie'] as string[] | undefined;
  const cookie = cookies?.find((value) => value.startsWith('kuroha_session='));
  expect(cookie).toBeTruthy();
  return cookie as string;
}

describe('Identity (e2e)', () => {
  let app: INestApplication;
  let database: DatabaseService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app, loadApiEnv());
    await app.init();
    database = app.get(DatabaseService);
  });

  beforeEach(async () => {
    await database.query(`
      TRUNCATE TABLE
        auth_events,
        auth_rate_limits,
        email_verification_tokens,
        password_reset_tokens,
        sessions,
        users
      RESTART IDENTITY CASCADE
    `);
  });

  afterAll(async () => {
    await app.close();
  });

  it('registers, verifies, signs in, updates the profile, lists sessions, and signs out', async () => {
    const agent = request.agent(app.getHttpServer());
    const email = 'lifecycle@example.test';
    const { csrfToken, user } = await verifyAndLogin(agent, email);

    expect(user.displayName).toBe('Test User');
    expect(csrfToken).toHaveLength(43);

    const freshAgent = request.agent(app.getHttpServer());
    const secondLogin = await loginExisting(freshAgent, email);

    const loginCookie = sessionCookie(secondLogin.response);
    expect(loginCookie).toContain('HttpOnly');
    expect(loginCookie).toContain('SameSite=Lax');
    expect(loginCookie).not.toContain('Secure');
    const activeCsrfToken = csrfToken;

    const me = await agent.get('/api/v1/users/me').expect(200);
    expect(me.body.email).toBe(email);
    expect(me.body.displayName).toBe('Test User');
    expect(me.body.emailVerified).toBe(true);

    const updated = await agent
      .patch('/api/v1/users/me')
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', activeCsrfToken)
      .send({
        displayName: 'Updated Tester',
        locale: 'en',
        preferences: { theme: 'light', reduceMotion: true },
      })
      .expect(200);

    expect(updated.body.displayName).toBe('Updated Tester');
    expect(updated.body.locale).toBe('en');
    expect(updated.body.preferences).toEqual({ theme: 'light', reduceMotion: true });

    const sessions = await agent.get('/api/v1/users/me/sessions').expect(200);
    expect(sessions.body.sessions).toHaveLength(2);
    expect(sessions.body.sessions.some((session: { current: boolean }) => session.current)).toBe(
      true,
    );

    await agent
      .post('/api/v1/auth/logout')
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', activeCsrfToken)
      .expect(204);

    await agent.get('/api/v1/users/me').expect(401);
  });

  it('rejects missing or mismatched CSRF tokens and cross-site writes', async () => {
    const agent = request.agent(app.getHttpServer());
    const { csrfToken } = await verifyAndLogin(agent, 'csrf@example.test');

    const missing = await agent
      .patch('/api/v1/users/me')
      .set('Origin', ORIGIN)
      .send({ displayName: 'No Token' })
      .expect(403);
    expect(missing.body.error.code).toBe('CSRF_INVALID');

    const mismatched = await agent
      .patch('/api/v1/users/me')
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', 'not-the-cookie-token')
      .send({ displayName: 'Wrong Token' })
      .expect(403);
    expect(mismatched.body.error.code).toBe('CSRF_INVALID');

    const crossSite = await agent
      .patch('/api/v1/users/me')
      .set('Origin', 'https://evil.example')
      .set('X-CSRF-Token', csrfToken)
      .send({ displayName: 'Cross Site' })
      .expect(403);
    expect(crossSite.body.error.code).toBe('ORIGIN_NOT_ALLOWED');

    await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
  });

  it('does not disclose whether an email is registered', async () => {
    const first = request.agent(app.getHttpServer());
    await registerUser(first, 'enumeration@example.test');

    const second = request.agent(app.getHttpServer());
    await second.get('/api/v1/auth/csrf').expect(200);
    const duplicate = await second
      .post('/api/v1/auth/register')
      .set('Origin', ORIGIN)
      .send({ email: 'enumeration@example.test', password: PASSWORD, displayName: 'Duplicate' })
      .expect(202);

    expect(duplicate.body.devVerificationToken).toBeUndefined();
    expect(duplicate.body.message).toBe(
      'If the address can be registered, check your email for the next step.',
    );

    const unverified = await second
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'enumeration@example.test', password: PASSWORD })
      .expect(403);
    expect(unverified.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    const wrongPassword = await second
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'enumeration@example.test', password: 'WrongPassword123' })
      .expect(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');

    const unknown = await second
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'nobody@example.test', password: PASSWORD })
      .expect(401);
    expect(unknown.body.error.message).toBe(wrongPassword.body.error.message);
  });

  it('resets a password, revokes existing sessions, and rejects token reuse', async () => {
    const agent = request.agent(app.getHttpServer());
    const email = 'recovery@example.test';
    const { csrfToken } = await verifyAndLogin(agent, email);

    const recovery = await agent
      .post('/api/v1/auth/recovery')
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', csrfToken)
      .send({ email })
      .expect(202);

    const resetToken = recovery.body.devResetToken as string;
    expect(resetToken).toBeTruthy();
    const recoveryCsrfToken = cookieFromResponse(recovery, 'kuroha_csrf');

    await agent
      .post('/api/v1/auth/recovery/confirm')
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', recoveryCsrfToken)
      .send({ token: resetToken, password: 'NewCorrectHorseBattery1' })
      .expect(200);

    await agent.get('/api/v1/users/me').expect(401);

    await agent
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email, password: PASSWORD })
      .expect(401);

    const newLogin = await agent
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email, password: 'NewCorrectHorseBattery1' })
      .expect(200);
    const newCsrfToken = newLogin.body.csrfToken as string;

    await agent
      .post('/api/v1/auth/recovery/confirm')
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', newCsrfToken)
      .send({ token: resetToken, password: 'AnotherCorrectHorse1' })
      .expect(400);

    const unknown = await agent
      .post('/api/v1/auth/recovery')
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', newCsrfToken)
      .send({ email: 'missing@example.test' })
      .expect(202);
    expect(unknown.body.devResetToken).toBeUndefined();
  });

  it('revokes another session by id without affecting the current one', async () => {
    const first = request.agent(app.getHttpServer());
    const second = request.agent(app.getHttpServer());
    const email = 'sessions@example.test';

    await verifyAndLogin(first, email);
    const { csrfToken } = await loginExisting(second, email);

    const list = await second.get('/api/v1/users/me/sessions').expect(200);
    expect(list.body.sessions).toHaveLength(2);
    const other = list.body.sessions.find((session: { current: boolean }) => !session.current);
    expect(other).toBeTruthy();

    await second
      .delete(`/api/v1/users/me/sessions/${other.id as string}`)
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', csrfToken)
      .expect(204);

    await first.get('/api/v1/users/me').expect(401);
    await second.get('/api/v1/users/me').expect(200);

    await second
      .delete('/api/v1/users/me/sessions/00000000-0000-4000-8000-000000000000')
      .set('Origin', ORIGIN)
      .set('X-CSRF-Token', csrfToken)
      .expect(404);
  });

  it('rate limits repeated registration attempts', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent.get('/api/v1/auth/csrf').expect(200);

    for (let index = 0; index < 5; index += 1) {
      await agent
        .post('/api/v1/auth/register')
        .set('Origin', ORIGIN)
        .send({
          email: `rate-${index}@example.test`,
          password: PASSWORD,
          displayName: `Rate ${index}`,
        })
        .expect(202);
    }

    const limited = await agent
      .post('/api/v1/auth/register')
      .set('Origin', ORIGIN)
      .send({
        email: 'rate-limited@example.test',
        password: PASSWORD,
        displayName: 'Rate Limited',
      })
      .expect(429);

    expect(limited.body.error.code).toBe('RATE_LIMITED');
  });
});
