import 'server-only';

import { hash, verify } from '@node-rs/argon2';
import { passkey } from '@better-auth/passkey';
import { betterAuth } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { genericOAuth, twoFactor } from 'better-auth/plugins';

import {
  auditAuthRequest,
  auditEmailVerification,
  auditPasswordReset,
  auditSessionEnded,
  auditStepUpRevocation,
  recordAuthAudit,
  type AuthAuditEntry,
} from './auth-audit';
import { pool } from './database';
import { sendAuthEmail } from './email';
import { revokeStepUpGrantsForAuthEntry, revokeStepUpGrantsForUser } from './step-up-grants';

const secret = process.env.BETTER_AUTH_SECRET;
if (!secret || secret.length < 32) {
  throw new Error('BETTER_AUTH_SECRET must be at least 32 characters.');
}

const baseURL = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000';
const appURL = process.env.NEXT_PUBLIC_APP_URL ?? baseURL;
const cookieDomain = process.env.COOKIE_DOMAIN;

// WebAuthn binds credentials to a registrable domain (the RP ID) and to the
// exact origin used by the browser. Both default to the public app URL and can
// be overridden for custom domains or a separate frontend origin.
const passkeyRpId = process.env.PASSKEY_RP_ID ?? new URL(appURL).hostname;
const passkeyOrigin = (process.env.PASSKEY_ORIGIN ?? appURL).replace(/\/$/, '');

const trustedOrigins = Array.from(
  new Set(
    [appURL, baseURL, ...(process.env.TRUSTED_ORIGINS?.split(',') ?? [])]
      .map((origin) => origin.trim())
      .filter(Boolean),
  ),
);

const oidcProviderId = process.env.OIDC_PROVIDER_ID ?? 'oidc';
const oidcClientId = process.env.OIDC_CLIENT_ID;
const oidcClientSecret = process.env.OIDC_CLIENT_SECRET;
const oidcDiscoveryUrl = process.env.OIDC_DISCOVERY_URL;

function positiveLimit(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

const signUpLimit = positiveLimit(process.env.AUTH_SIGNUP_RATE_LIMIT_MAX, 5);
const signInLimit = positiveLimit(process.env.AUTH_SIGNIN_RATE_LIMIT_MAX, 10);
const resetLimit = positiveLimit(process.env.AUTH_RESET_RATE_LIMIT_MAX, 5);
const twoFactorLimit = positiveLimit(process.env.AUTH_TWO_FACTOR_RATE_LIMIT_MAX, 3);
const changePasswordLimit = positiveLimit(process.env.AUTH_CHANGE_PASSWORD_RATE_LIMIT_MAX, 3);
const generalLimit = positiveLimit(process.env.AUTH_GENERAL_RATE_LIMIT_MAX, 100);

async function afterAuthAudit(entry: AuthAuditEntry | null): Promise<void> {
  if (!entry) {
    return;
  }

  const revoked = await revokeStepUpGrantsForAuthEntry(entry, (userId) =>
    revokeStepUpGrantsForUser(userId, pool),
  );

  if (revoked > 0) {
    await auditStepUpRevocation(entry.userId, entry.action, revoked, (auditEntry) =>
      recordAuthAudit(auditEntry, pool),
    );
  }
}

const plugins = [
  passkey({
    rpID: passkeyRpId,
    rpName: 'KUROHA',
    origin: passkeyOrigin,
  }),
  twoFactor({ issuer: 'KUROHA' }),
  ...(oidcClientId && oidcClientSecret && oidcDiscoveryUrl
    ? [
        genericOAuth({
          config: [
            {
              providerId: oidcProviderId,
              clientId: oidcClientId,
              clientSecret: oidcClientSecret,
              discoveryUrl: oidcDiscoveryUrl,
              scopes: ['openid', 'email', 'profile'],
              pkce: true,
            },
          ],
        }),
      ]
    : []),
];

export const auth = betterAuth({
  database: pool,
  secret,
  baseURL,
  basePath: '/api/auth',
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    password: {
      hash: (password) =>
        hash(password, {
          memoryCost: 19_456,
          timeCost: 2,
          outputLen: 32,
          parallelism: 1,
        }),
      verify: ({ hash: passwordHash, password }) =>
        verify(passwordHash, password, {
          memoryCost: 19_456,
          timeCost: 2,
          outputLen: 32,
          parallelism: 1,
        }),
    },
    sendResetPassword: async ({ user, url }) => {
      sendAuthEmail({
        to: user.email,
        subject: 'Reset your KUROHA password',
        url,
        kind: 'password-reset',
      });
    },
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 60,
    onPasswordReset: async ({ user }) => {
      const entry = await auditPasswordReset(user.id, (auditEntry) =>
        recordAuthAudit(auditEntry, pool),
      );
      await afterAuthAudit(entry);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: false,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      sendAuthEmail({
        to: user.email,
        subject: 'Verify your KUROHA email',
        url,
        kind: 'verification',
      });
    },
    afterEmailVerification: async (user) => {
      const entry = await auditEmailVerification(user.id, (auditEntry) =>
        recordAuthAudit(auditEntry, pool),
      );
      await afterAuthAudit(entry);
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: false,
    },
  },
  user: {
    additionalFields: {
      locale: {
        type: 'string',
        required: false,
        defaultValue: 'en',
        input: true,
      },
      theme: {
        type: 'string',
        required: false,
        defaultValue: 'dark',
        input: true,
      },
      reduceMotion: {
        type: 'boolean',
        required: false,
        defaultValue: false,
        input: true,
      },
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: generalLimit,
    storage: 'database',
    customRules: {
      '/sign-in/email': { window: 900, max: signInLimit },
      '/sign-up/email': { window: 3600, max: signUpLimit },
      '/request-password-reset': { window: 900, max: resetLimit },
      '/two-factor/verify-totp': { window: 10, max: twoFactorLimit },
      '/change-password': { window: 10, max: changePasswordLimit },
    },
  },
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      const returned = ctx.context.returned;
      const newSessionUserId = ctx.context.newSession?.user?.id ?? null;
      if (returned === undefined && !newSessionUserId) {
        return;
      }

      let resolvedUserId: string | null = null;
      if (
        ctx.path === '/sign-in/email' &&
        !(returned !== undefined && returned !== null && !(returned instanceof Error)) &&
        typeof (ctx.body as { email?: unknown } | undefined)?.email === 'string'
      ) {
        const email = ((ctx.body as { email: string }).email ?? '').trim().toLowerCase();
        if (email) {
          try {
            const result = await pool.query<{ id: string }>(
              'select id from "user" where lower(email) = $1 limit 1',
              [email],
            );
            resolvedUserId = result.rows[0]?.id ?? null;
          } catch {
            // Best-effort only: a lookup failure must not affect the sign-in response.
            resolvedUserId = null;
          }
        }
      }

      const entry = await auditAuthRequest(
        {
          path: ctx.path,
          userId: ctx.context.session?.user?.id,
          newSessionUserId,
          returned,
          previousTwoFactorEnabled: ctx.context.session
            ? ctx.context.session.user.twoFactorEnabled === true
            : null,
          resolvedUserId,
        },
        (auditEntry) => recordAuthAudit(auditEntry, pool),
      );
      await afterAuthAudit(entry);
    }),
  },
  databaseHooks: {
    session: {
      delete: {
        after: async (session) => {
          await auditSessionEnded(session.userId, (entry) => recordAuthAudit(entry, pool));
        },
      },
    },
  },
  advanced: {
    database: {
      generateId: 'uuid',
    },
    useSecureCookies:
      process.env.BETTER_AUTH_URL?.startsWith('https://') ??
      process.env.NODE_ENV === 'production',
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    },
    ...(cookieDomain
      ? {
          crossSubDomainCookies: {
            enabled: true,
            domain: cookieDomain,
          },
        }
      : {}),
  },
  plugins,
});
