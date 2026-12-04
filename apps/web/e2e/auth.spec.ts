import { createHmac } from 'node:crypto';

import { expect, test } from '@playwright/test';
import { Pool } from 'pg';

import {
  expectNoSeriousAxeViolations,
  NEW_PASSWORD,
  PASSWORD,
  registerAndVerify,
  signIn,
  uniqueEmail,
} from './helpers';

function decodeBase32(secret: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const character of secret.replace(/=+$/, '').toUpperCase()) {
    const index = alphabet.indexOf(character);
    if (index === -1) {
      continue;
    }
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

function totpCode(secret: string, now = Date.now()): string {
  const counter = Math.floor(now / 1000 / 30);
  const message = Buffer.alloc(8);
  message.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  message.writeUInt32BE(counter % 2 ** 32, 4);
  const digest = createHmac('sha1', decodeBase32(secret)).update(message).digest();
  const offset = (digest[digest.length - 1] ?? 0) & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 1_000_000).padStart(6, '0');
}

test.describe('identity flows', () => {
  test('registers, verifies, signs in, updates profile, and signs out', async ({
    page,
    isMobile,
  }) => {
    const email = uniqueEmail('e2e-profile');

    await registerAndVerify(page, email, 'E2E Tester');
    await signIn(page, email, PASSWORD);

    await expect(page.getByText('Signed in (password)')).toBeVisible();
    await expect(page.getByText(/Showing \d+ of \d+ events?/)).toBeVisible();
    await page.getByLabel('Show').selectOption('session');
    await expect(page.getByText('No activity matches these filters.')).toBeVisible();
    await page.getByLabel('Show').selectOption('sign-in');
    await expect(page.getByText('Signed in (password)')).toBeVisible();
    await page.getByLabel('Show').selectOption('all');
    await expect(page.getByText(email)).toBeVisible();

    await page.getByLabel('From', { exact: true }).fill('2000-01-01');
    await page.getByLabel('To', { exact: true }).fill('2000-01-02');
    await page.getByRole('button', { name: 'Apply dates' }).click();
    await expect(page.getByText('No activity matches these filters.')).toBeVisible();
    await page.getByRole('button', { name: 'Clear dates' }).click();
    await expect(page.getByText('Signed in (password)')).toBeVisible();

    await expect(page.getByText('Current', { exact: true })).toBeVisible();

    const apiResponse = await page.request.get('http://localhost:3001/api/v1/users/me');
    expect(apiResponse.status()).toBe(200);
    const apiUser = (await apiResponse.json()) as { id: string; email: string };
    expect(apiUser.email).toBe(email);

    await page.getByLabel('Display name').fill('E2E Updated');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Profile and preferences saved.')).toBeVisible();

    await page.locator('#main-content').getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Knowledge Without Boundaries',
    );
    if (isMobile) {
      await page.getByRole('button', { name: 'Open menu' }).click();
    }
    await expect(page.getByRole('link', { name: 'Sign in' }).first()).toBeVisible();

    const databaseUrl =
      process.env.TEST_APP_DATABASE_URL ??
      'postgresql://kuroha_app:kuroha_app_local_dev@localhost:5432/kuroha_test';
    const pool = new Pool({ connectionString: databaseUrl, max: 1 });
    const client = await pool.connect();

    try {
      await client.query('begin');
      await client.query("select set_config('app.user_id', $1, true)", [apiUser.id]);
      await expect
        .poll(async () => {
          const result = await client.query<{ count: string }>(
            `select count(*)::text as count
               from audit_events
              where actor_user_id = $1 and action = 'auth.session_ended'`,
            [apiUser.id],
          );
          return Number(result.rows[0]?.count ?? 0);
        })
        .toBe(1);
      const audit = await client.query<{ metadata_redacted: Record<string, unknown> }>(
        `select metadata_redacted
           from audit_events
          where actor_user_id = $1 and action = 'auth.session_ended'
          order by created_at desc
          limit 1`,
        [apiUser.id],
      );
      expect(audit.rows[0]?.metadata_redacted).toEqual({});
    } finally {
      await client.query('rollback').catch(() => undefined);
      client.release();
      await pool.end();
    }
  });

  test('changes the account password from settings', async ({ page }) => {
    const email = uniqueEmail('e2e-password-change');

    await registerAndVerify(page, email, 'Password Tester');
    await signIn(page, email, PASSWORD);
    await page.goto('/account');

    await page.getByLabel('Current password').fill('wrong-password-123');
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('The current password is incorrect.')).toBeVisible();

    await page.getByLabel('Current password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Password changed. Other sessions were signed out.')).toBeVisible();

    await page.reload();
    await expect(page.getByText(/Password changed/)).toBeVisible();

    await page.locator('#main-content').getByRole('button', { name: 'Sign out' }).click();
    await page.goto('/login');
    await signIn(page, email, NEW_PASSWORD);
    await page.reload();
    await expect(page.getByText(/Password changed/)).toBeVisible({ timeout: 10_000 });
  });

  test('audits revocation of another session', async ({ page, request }) => {
    const email = uniqueEmail('e2e-session-revoke');

    await registerAndVerify(page, email, 'Revoke Tester');
    await signIn(page, email, PASSWORD);

    const apiResponse = await page.request.get('http://localhost:3001/api/v1/users/me');
    expect(apiResponse.status()).toBe(200);
    const apiUser = (await apiResponse.json()) as { id: string };

    const secondSignIn = await request.post('http://localhost:3000/api/auth/sign-in/email', {
      headers: { origin: 'http://localhost:3000' },
      data: { email, password: PASSWORD },
    });
    expect(secondSignIn.status()).toBe(200);

    await page.reload();
    const revoke = page.getByRole('button', { name: 'Revoke' });
    await expect(revoke).toHaveCount(1);
    await revoke.click();
    await expect(page.getByText('Session revoked.')).toBeVisible();

    const databaseUrl =
      process.env.TEST_APP_DATABASE_URL ??
      'postgresql://kuroha_app:kuroha_app_local_dev@localhost:5432/kuroha_test';
    const pool = new Pool({ connectionString: databaseUrl, max: 1 });
    const client = await pool.connect();

    try {
      await client.query('begin');
      await client.query("select set_config('app.user_id', $1, true)", [apiUser.id]);
      await expect
        .poll(async () => {
          const result = await client.query<{ count: string }>(
            `select count(*)::text as count
               from audit_events
              where actor_user_id = $1 and action = 'auth.session_ended'`,
            [apiUser.id],
          );
          return Number(result.rows[0]?.count ?? 0);
        })
        .toBe(1);
      const audit = await client.query<{ metadata_redacted: Record<string, unknown> }>(
        `select metadata_redacted
           from audit_events
          where actor_user_id = $1 and action = 'auth.session_ended'
          order by created_at desc
          limit 1`,
        [apiUser.id],
      );
      expect(audit.rows[0]?.metadata_redacted).toEqual({});
    } finally {
      await client.query('rollback').catch(() => undefined);
      client.release();
      await pool.end();
    }
  });

  test('revokes step-up grants when the password changes', async ({ page }) => {
    const email = uniqueEmail('e2e-step-up-revoke');

    await registerAndVerify(page, email, 'Step-Up Revoke Tester');
    await signIn(page, email, PASSWORD);

    const apiResponse = await page.request.get('http://localhost:3001/api/v1/users/me');
    expect(apiResponse.status()).toBe(200);
    const apiUser = (await apiResponse.json()) as { id: string };

    const confirmed = await page.request.post('http://localhost:3001/api/v1/auth/step-up', {
      data: { password: PASSWORD, scope: 'platform:flags_manage' },
    });
    expect(confirmed.status()).toBe(201);
    expect((await confirmed.json()) as { active: boolean; scopes: string[] }).toMatchObject({
      active: true,
      scopes: ['platform:flags_manage'],
    });

    const changed = await page.request.post('http://localhost:3000/api/auth/change-password', {
      headers: { origin: 'http://localhost:3000' },
      data: {
        currentPassword: PASSWORD,
        newPassword: NEW_PASSWORD,
        revokeOtherSessions: false,
      },
    });
    expect(changed.status()).toBe(200);

    const status = await page.request.get('http://localhost:3001/api/v1/auth/step-up');
    expect(status.status()).toBe(200);
    expect(await status.json()).toEqual({ active: false, expiresAt: null, scopes: [] });

    const databaseUrl =
      process.env.TEST_APP_DATABASE_URL ??
      'postgresql://kuroha_app:kuroha_app_local_dev@localhost:5432/kuroha_test';
    const pool = new Pool({ connectionString: databaseUrl, max: 1 });
    const client = await pool.connect();

    try {
      await client.query('begin');
      await client.query("select set_config('app.user_id', $1, true)", [apiUser.id]);
      await expect
        .poll(async () => {
          const result = await client.query<{ count: string }>(
            `select count(*)::text as count
               from audit_events
              where actor_user_id = $1 and action = 'auth.step_up_revoked'`,
            [apiUser.id],
          );
          return Number(result.rows[0]?.count ?? 0);
        })
        .toBe(1);
      const audit = await client.query<{ metadata_redacted: Record<string, unknown> }>(
        `select metadata_redacted
           from audit_events
          where actor_user_id = $1 and action = 'auth.step_up_revoked'
          order by created_at desc
          limit 1`,
        [apiUser.id],
      );
      expect(audit.rows[0]?.metadata_redacted).toEqual({
        reason: 'auth.password_changed',
        count: 1,
      });
    } finally {
      await client.query('rollback').catch(() => undefined);
      client.release();
      await pool.end();
    }

    await page.goto('/account');
    await expect(page.getByText('Sensitive actions locked (password change)')).toBeVisible();
    await expect(
      page.getByText('Sensitive action confirmed: manage feature flags (password)'),
    ).toBeVisible();
  });

  test('signs out other sessions from account settings', async ({ page, request }) => {
    const email = uniqueEmail('e2e-session-revoke-others');

    await registerAndVerify(page, email, 'Other Sessions Tester');
    await signIn(page, email, PASSWORD);

    const secondSignIn = await request.post('http://localhost:3000/api/auth/sign-in/email', {
      headers: { origin: 'http://localhost:3000' },
      data: { email, password: PASSWORD },
    });
    expect(secondSignIn.status()).toBe(200);

    await page.reload();
    await expect(page.getByRole('button', { name: 'Revoke' })).toHaveCount(1);
    await page.getByRole('button', { name: 'Sign out other sessions (1)', exact: true }).click();
    await expect(
      page.getByText('Sign out 1 other session? They will need to sign in again.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('button', { name: 'Revoke' })).toHaveCount(1);

    const keptSession = await request.get('http://localhost:3000/api/auth/get-session');
    expect(keptSession.status()).toBe(200);
    expect((await keptSession.json()) as { user?: { email?: string } }).toMatchObject({
      user: { email },
    });

    await page.getByRole('button', { name: 'Sign out other sessions (1)', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm sign-out' }).click();
    await expect(page.getByText('Other sessions were signed out.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Revoke' })).toHaveCount(0);

    const revokedSession = await request.get('http://localhost:3000/api/auth/get-session');
    expect(revokedSession.status()).toBe(200);
    expect(await revokedSession.json()).toBeNull();

    const currentSession = await page.request.get('http://localhost:3000/api/auth/get-session');
    expect(currentSession.status()).toBe(200);
    expect((await currentSession.json()) as { user?: { email?: string } }).toMatchObject({
      user: { email },
    });
  });

  test('requests and completes password recovery', async ({ page }) => {
    const email = uniqueEmail('e2e-recovery');

    await registerAndVerify(page, email, 'Recovery Tester');
    await signIn(page, email, PASSWORD);

    const sessionResponse = await page.request.get('http://localhost:3000/api/auth/get-session');
    expect(sessionResponse.status()).toBe(200);
    const session = (await sessionResponse.json()) as { user: { id: string } };

    await page.locator('#main-content').getByRole('button', { name: 'Sign out' }).click();
    await page.goto('/forgot-password');
    const send = page.getByRole('button', { name: 'Send recovery link' });
    await expect(send).toBeEnabled();
    await page.getByLabel('Email').fill(email);
    await send.click();

    const resetLink = page.getByRole('link', { name: 'Reset this password' });
    await expect(resetLink).toBeVisible();
    await resetLink.click();

    const reset = page.getByRole('button', { name: 'Reset password' });
    await expect(reset).toBeEnabled();
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
    await reset.click();
    await expect(
      page.getByText('Your password has been reset and existing sessions were revoked.'),
    ).toBeVisible();

    const databaseUrl =
      process.env.TEST_APP_DATABASE_URL ??
      'postgresql://kuroha_app:kuroha_app_local_dev@localhost:5432/kuroha_test';
    const pool = new Pool({ connectionString: databaseUrl, max: 1 });
    const client = await pool.connect();

    try {
      await client.query('begin');
      await client.query("select set_config('app.user_id', $1, true)", [session.user.id]);
      await expect
        .poll(async () => {
          const result = await client.query<{ count: string }>(
            `select count(*)::text as count
               from audit_events
              where actor_user_id = $1 and action = 'auth.password_reset'`,
            [session.user.id],
          );
          return Number(result.rows[0]?.count ?? 0);
        })
        .toBe(1);
    } finally {
      await client.query('rollback').catch(() => undefined);
      client.release();
      await pool.end();
    }

    await page.getByRole('link', { name: 'Sign in with the new password' }).click();
    await signIn(page, email, NEW_PASSWORD);

    await page.goto('/account');
    await expect(page.getByRole('heading', { name: 'Security activity' })).toBeVisible();
    await expect(page.getByText('Password reset')).toBeVisible();
  });

  test('audits the start of MFA enrolment', async ({ page }) => {
    const email = uniqueEmail('e2e-auth-audit');

    await registerAndVerify(page, email, 'Audit Tester');
    await signIn(page, email, PASSWORD);

    const sessionResponse = await page.request.get('http://localhost:3000/api/auth/get-session');
    expect(sessionResponse.status()).toBe(200);
    const session = (await sessionResponse.json()) as { user: { id: string } };

    const enableResponse = await page.request.post(
      'http://localhost:3000/api/auth/two-factor/enable',
      {
        headers: { origin: 'http://localhost:3000' },
        data: { password: PASSWORD },
      },
    );
    expect(enableResponse.status()).toBe(200);

    const databaseUrl =
      process.env.TEST_APP_DATABASE_URL ??
      'postgresql://kuroha_app:kuroha_app_local_dev@localhost:5432/kuroha_test';
    const pool = new Pool({ connectionString: databaseUrl, max: 1 });
    const client = await pool.connect();

    try {
      await client.query('begin');
      await client.query("select set_config('app.user_id', $1, true)", [session.user.id]);
      await expect
        .poll(async () => {
          const result = await client.query<{ count: string }>(
            `select count(*)::text as count
               from audit_events
              where actor_user_id = $1 and action = 'auth.mfa_enrolment_started'`,
            [session.user.id],
          );
          return Number(result.rows[0]?.count ?? 0);
        })
        .toBe(1);
    } finally {
      await client.query('rollback').catch(() => undefined);
      client.release();
      await pool.end();
    }

    await page.goto('/account');
    await expect(page.getByRole('heading', { name: 'Security activity' })).toBeVisible();
    await expect(page.getByText('Two-factor enrolment started')).toBeVisible();
  });

  test('audits completed TOTP and backup-code sign-ins', async ({ page }) => {
    const email = uniqueEmail('e2e-mfa-signin');
    const origin = 'http://localhost:3000';

    await registerAndVerify(page, email, 'MFA Sign-in Tester');
    await signIn(page, email, PASSWORD);

    const enableResponse = await page.request.post(`${origin}/api/auth/two-factor/enable`, {
      headers: { origin },
      data: { password: PASSWORD },
    });
    expect(enableResponse.status()).toBe(200);
    const enrolment = (await enableResponse.json()) as {
      totpURI: string;
      backupCodes: string[];
    };
    const secret = new URL(enrolment.totpURI).searchParams.get('secret');
    if (!secret) {
      throw new Error('The TOTP enrolment did not include a secret.');
    }
    const backupCode = enrolment.backupCodes[0];
    if (!backupCode) {
      throw new Error('The TOTP enrolment did not include backup codes.');
    }

    const enrolResponse = await page.request.post(`${origin}/api/auth/two-factor/verify-totp`, {
      headers: { origin },
      data: { code: totpCode(secret) },
    });
    expect(enrolResponse.status()).toBe(200);

    await page.request.post(`${origin}/api/auth/sign-out`, { headers: { origin } });

    async function signInWithSecondFactor(code: string) {
      await page.goto('/login');
      await page.getByLabel('Email').fill(email);
      await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await expect(page.getByLabel('Authentication code')).toBeVisible();
      await page.getByLabel('Authentication code').fill(code);
      await page.getByRole('button', { name: 'Verify and sign in' }).click();
      await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
    }

    await signInWithSecondFactor(totpCode(secret));
    await expect(page.getByText('Signed in (authenticator app)')).toBeVisible();

    await page.request.post(`${origin}/api/auth/sign-out`, { headers: { origin } });
    await signInWithSecondFactor(backupCode);
    await expect(page.getByText('Signed in (backup code)')).toBeVisible();
  });

  test('login and registration pages have no critical axe violations', async ({ page }) => {
    await page.goto('/login');
    await expectNoSeriousAxeViolations(page);

    await page.goto('/register');
    await expectNoSeriousAxeViolations(page);
  });
});
