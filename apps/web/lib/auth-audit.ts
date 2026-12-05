import type { Pool } from 'pg';

export type AuthAuditAction =
  | 'auth.signed_in'
  | 'auth.sign_in_failed'
  | 'auth.session_ended'
  | 'auth.password_changed'
  | 'auth.password_reset'
  | 'auth.email_verified'
  | 'auth.mfa_enrolment_started'
  | 'auth.mfa_enabled'
  | 'auth.mfa_disabled'
  | 'auth.backup_codes_regenerated'
  | 'auth.passkey_added'
  | 'auth.passkey_removed'
  | 'auth.step_up_revoked';

export type AuthAuditEntry = {
  userId: string;
  action: AuthAuditAction;
  metadata: Record<string, unknown>;
};

export type AuthAuditInput = {
  path?: string;
  userId?: string | null;
  newSessionUserId?: string | null;
  returned?: unknown;
  previousTwoFactorEnabled?: boolean | null;
  /**
   * Known account id resolved by the caller (for example by normalized email on
   * a failed password sign-in). Never derived from user input stored in audit
   * metadata.
   */
  resolvedUserId?: string | null;
};

const OAUTH_CALLBACK_PATH = /^\/callback\/([a-z0-9_-]{1,40})$/i;

// A completed second-factor sign-in creates the first session for the request.
// The same TOTP endpoint is also used while signed in to finish enrolment.
const TWO_FACTOR_SIGN_IN_METHODS: Record<string, string> = {
  '/two-factor/verify-totp': 'totp',
  '/two-factor/verify-backup-code': 'backup-code',
};

const SIGN_IN_FAILURE_METHODS: Record<string, string> = {
  '/sign-in/email': 'password',
  '/passkey/verify-authentication': 'passkey',
  '/two-factor/verify-totp': 'totp',
  '/two-factor/verify-backup-code': 'backup-code',
  '/callback': 'oidc',
};

function signInFailureMethod(path: string): string | null {
  if (path in SIGN_IN_FAILURE_METHODS) {
    return SIGN_IN_FAILURE_METHODS[path] ?? null;
  }
  return /^\/callback\/[a-z0-9_-]{1,40}$/i.test(path) ? 'oidc' : null;
}

function signInFailureReason(
  returned: unknown,
): 'invalid_credentials' | 'invalid_code' | 'rate_limited' | 'unknown' {
  const record = asRecord(returned);
  const errorMessage = returned instanceof Error ? returned.message : '';
  const message = (
    typeof record?.message === 'string' ? record.message : errorMessage
  ).toLowerCase();
  const code = typeof record?.code === 'string' ? record.code.toUpperCase() : '';
  const status = typeof record?.status === 'number' ? record.status : null;

  if (status === 429 || code.includes('RATE_LIMIT') || message.includes('too many')) {
    return 'rate_limited';
  }
  if (
    code === 'INVALID_TWO_FACTOR_AUTHENTICATION' ||
    code === 'INVALID_CODE' ||
    (code.includes('TWO_FACTOR') && code.includes('INVALID')) ||
    message.includes('invalid code') ||
    message.includes('invalid two factor')
  ) {
    return 'invalid_code';
  }
  if (
    code === 'INVALID_EMAIL_OR_PASSWORD' ||
    code === 'INVALID_PASSWORD' ||
    code === 'INVALID_CREDENTIALS' ||
    message.includes('invalid email or password') ||
    message.includes('invalid password') ||
    message.includes('invalid credentials')
  ) {
    return 'invalid_credentials';
  }
  return 'unknown';
}

const DIRECT_ACTIONS: Record<string, AuthAuditAction> = {
  '/sign-in/email': 'auth.signed_in',
  '/passkey/verify-authentication': 'auth.signed_in',
  '/change-password': 'auth.password_changed',
  '/two-factor/enable': 'auth.mfa_enrolment_started',
  '/two-factor/disable': 'auth.mfa_disabled',
  '/two-factor/generate-backup-codes': 'auth.backup_codes_regenerated',
  '/passkey/verify-registration': 'auth.passkey_added',
  '/passkey/delete-passkey': 'auth.passkey_removed',
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function safeMethod(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^[a-z0-9_-]{1,20}$/i.test(value) ? value : fallback;
}

function succeeded(returned: unknown): boolean {
  return (
    returned !== undefined &&
    returned !== null &&
    !(returned instanceof Error) &&
    !isAuthFailure(returned)
  );
}

function isAuthFailure(returned: unknown): boolean {
  if (returned instanceof Error) {
    return true;
  }
  const record = asRecord(returned);
  if (!record) {
    return false;
  }
  const status = typeof record.status === 'number' ? record.status : null;
  const statusCode = typeof record.statusCode === 'number' ? record.statusCode : null;
  if ((status !== null && status >= 400) || (statusCode !== null && statusCode >= 400)) {
    return true;
  }
  if (record.ok === false) {
    return true;
  }
  if (typeof record.error === 'string' && record.error.length > 0) {
    return true;
  }
  if (asRecord(record.error)) {
    return true;
  }
  return false;
}

function responseUserId(
  path: string | undefined,
  returned: Record<string, unknown> | null,
): string | null {
  if (path !== '/sign-in/email' && path !== '/passkey/verify-authentication') {
    return null;
  }

  const id = asRecord(returned?.user)?.id;
  return typeof id === 'string' && id.length > 0 ? id : null;
}

/**
 * Maps a completed Better Auth request to a local audit entry.
 *
 * Only successful, authenticated requests produce an entry. The mapper stays
 * pure so path gating and metadata can be tested without a database. An OAuth
 * or OIDC callback redirects instead of returning a response, so it is mapped
 * from the new session that the callback established rather than from
 * `returned`. Completed TOTP and backup-code sign-ins are mapped the same way:
 * the second factor creates the request's first session, so the new session
 * identifies both the account and the fact that a sign-in just finished.
 */
export function resolveAuthAudit(input: AuthAuditInput): AuthAuditEntry | null {
  if (!input.path) {
    return null;
  }

  const oauthProvider = OAUTH_CALLBACK_PATH.exec(input.path)?.[1];

  if (oauthProvider) {
    const userId = input.newSessionUserId;
    if (!userId) {
      return null;
    }
    return {
      userId,
      action: 'auth.signed_in',
      metadata: { method: 'oidc', provider: oauthProvider },
    };
  }

  if (!succeeded(input.returned)) {
    return null;
  }

  const returned = asRecord(input.returned);
  const userId = input.userId ?? responseUserId(input.path, returned);

  if (input.path === '/two-factor/verify-totp') {
    const enabled = asRecord(returned?.user)?.twoFactorEnabled === true;
    if (enabled && input.previousTwoFactorEnabled === false) {
      return userId
        ? {
            userId,
            action: 'auth.mfa_enabled',
            metadata: { method: 'totp' },
          }
        : null;
    }
  }

  const twoFactorMethod = TWO_FACTOR_SIGN_IN_METHODS[input.path];
  if (twoFactorMethod) {
    // A completed second-factor sign-in has no request session yet. Better Auth
    // has just created the first session and exposed it as the new session;
    // without one, this was a verification inside an existing session.
    if (userId || !input.newSessionUserId) {
      return null;
    }
    return {
      userId: input.newSessionUserId,
      action: 'auth.signed_in',
      metadata: { method: twoFactorMethod },
    };
  }

  if (!userId) {
    return null;
  }

  const action = DIRECT_ACTIONS[input.path];
  if (!action) {
    return null;
  }

  if (input.path === '/sign-in/email') {
    return {
      userId,
      action,
      metadata: { method: 'password' },
    };
  }

  if (input.path === '/passkey/verify-authentication') {
    return {
      userId,
      action,
      metadata: { method: 'passkey' },
    };
  }

  if (input.path === '/change-password') {
    return {
      userId,
      action,
      metadata: { method: 'password' },
    };
  }

  if (input.path === '/two-factor/enable') {
    return {
      userId,
      action,
      metadata: { method: safeMethod(returned?.method, 'totp') },
    };
  }

  if (input.path === '/two-factor/generate-backup-codes') {
    const count = Array.isArray(returned?.backupCodes) ? returned.backupCodes.length : null;
    return {
      userId,
      action,
      metadata: count === null ? { method: 'totp' } : { method: 'totp', count },
    };
  }

  if (input.path === '/passkey/verify-registration' || input.path === '/passkey/delete-passkey') {
    return {
      userId,
      action,
      metadata: { method: 'passkey' },
    };
  }

  return {
    userId,
    action,
    metadata: { method: 'totp' },
  };
}

/**
 * Maps a failed sign-in attempt to a local audit entry.
 *
 * Privacy-safe default: only recorded when the account can be attributed to an
 * existing user id (authenticated context, response user id, or a caller-resolved
 * id). Unknown-account attempts are intentionally not recorded, which avoids
 * storing arbitrary emails and prevents account-enumeration records. Metadata
 * contains only the auth method and a coarse reason — never passwords, OTP codes,
 * reset tokens, emails, or raw provider errors.
 */
export function resolveSignInFailureAudit(input: AuthAuditInput): AuthAuditEntry | null {
  if (!input.path) {
    return null;
  }

  const method = signInFailureMethod(input.path);
  if (!method) {
    return null;
  }

  // Successful/redirecting sign-ins are handled by resolveAuthAudit.
  if (!isAuthFailure(input.returned)) {
    return null;
  }

  // A 2FA challenge response is not a failure.
  const returned = asRecord(input.returned);
  if (input.path === '/sign-in/email' && returned?.twoFactorRedirect === true) {
    return null;
  }

  const userId =
    input.userId ?? input.resolvedUserId ?? responseUserId(input.path, returned) ?? null;
  if (!userId) {
    return null;
  }

  return {
    userId,
    action: 'auth.sign_in_failed',
    metadata: {
      method,
      reason: signInFailureReason(input.returned),
    },
  };
}

/**
 * Maps a completed password reset to an audit entry.
 *
 * The reset endpoint is unauthenticated and returns only a status flag, so the
 * account comes from Better Auth's `onPasswordReset` callback rather than from
 * the request.
 */
export function resolvePasswordResetAudit(
  userId: string | null | undefined,
): AuthAuditEntry | null {
  if (!userId) {
    return null;
  }

  return {
    userId,
    action: 'auth.password_reset',
    metadata: {},
  };
}

/**
 * Writes a password-reset event best-effort.
 *
 * The reset request is unauthenticated and its response never includes the
 * account id, so Better Auth calls this from `onPasswordReset` after the new
 * password is saved and existing sessions are revoked.
 */
export async function auditPasswordReset(
  userId: string | null | undefined,
  write: (entry: AuthAuditEntry) => Promise<void>,
): Promise<AuthAuditEntry | null> {
  const entry = resolvePasswordResetAudit(userId);
  if (!entry) {
    return null;
  }

  try {
    await write(entry);
  } catch (error) {
    console.error('Authentication audit write failed.', {
      action: entry.action,
      path: '/reset-password',
      message: error instanceof Error ? error.message : 'unknown error',
    });
  }

  return entry;
}

/**
 * Maps a completed email verification to an audit entry.
 *
 * The verification link is unauthenticated, so the account comes from Better
 * Auth's `afterEmailVerification` callback rather than from the request.
 */
export function resolveEmailVerificationAudit(
  userId: string | null | undefined,
): AuthAuditEntry | null {
  if (!userId) {
    return null;
  }

  return {
    userId,
    action: 'auth.email_verified',
    metadata: {},
  };
}

/**
 * Writes an email-verification event best-effort.
 *
 * The address is already verified by the time this runs. An audit failure must
 * not turn a completed verification into a failed request.
 */
export async function auditEmailVerification(
  userId: string | null | undefined,
  write: (entry: AuthAuditEntry) => Promise<void>,
): Promise<AuthAuditEntry | null> {
  const entry = resolveEmailVerificationAudit(userId);
  if (!entry) {
    return null;
  }

  try {
    await write(entry);
  } catch (error) {
    console.error('Authentication audit write failed.', {
      action: entry.action,
      path: '/verify-email',
      message: error instanceof Error ? error.message : 'unknown error',
    });
  }

  return entry;
}

/**
 * Maps the automatic revocation of step-up grants to an audit entry.
 *
 * `reason` is the authentication action that invalidated the confirmation, for
 * example a password change. `count` is the number of removed grants and never
 * includes a session token or grant id.
 */
export function resolveStepUpRevocationAudit(
  userId: string | null | undefined,
  reason: AuthAuditAction,
  count: number,
): AuthAuditEntry | null {
  if (!userId) {
    return null;
  }

  return {
    userId,
    action: 'auth.step_up_revoked',
    metadata: { reason, count },
  };
}

/**
 * Writes a step-up grant revocation best-effort.
 *
 * The credential change or factor removal has already succeeded. An audit
 * failure must not turn it into a failed request, so the failure is logged
 * without any credential material.
 */
export async function auditStepUpRevocation(
  userId: string | null | undefined,
  reason: AuthAuditAction,
  count: number,
  write: (entry: AuthAuditEntry) => Promise<void>,
): Promise<AuthAuditEntry | null> {
  const entry = resolveStepUpRevocationAudit(userId, reason, count);
  if (!entry) {
    return null;
  }

  try {
    await write(entry);
  } catch (error) {
    console.error('Authentication audit write failed.', {
      action: entry.action,
      path: '/step-up-grants-revoked',
      message: error instanceof Error ? error.message : 'unknown error',
    });
  }

  return entry;
}

/**
 * Writes an authentication factor change into the append-only audit table.
 *
 * The web process has no request-scoped RLS context, so the actor is set for
 * this transaction only. The hash-chain trigger is SECURITY DEFINER and does
 * not require access to `audit_chain_state` from the runtime role.
 */
export async function recordAuthAudit(
  entry: AuthAuditEntry,
  database: Pick<Pool, 'connect'>,
): Promise<void> {
  const client = await database.connect();

  try {
    await client.query('begin');
    await client.query("select set_config('app.user_id', $1, true)", [entry.userId]);
    await client.query(
      `insert into audit_events
         (actor_user_id, wiki_id, action, target_type, target_id, reason, metadata_redacted)
       values ($1::uuid, null, $2, 'user', $1::text, null, $3::jsonb)`,
      [entry.userId, entry.action, JSON.stringify(entry.metadata)],
    );
    await client.query('commit');
  } catch (error) {
    try {
      await client.query('rollback');
    } catch {
      // The original database error is more useful than a rollback failure.
    }
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Maps a deleted session to a coarse local audit entry.
 *
 * Better Auth deletes session rows from sign-out, explicit revocation, password
 * reset, and expiry cleanup without passing the endpoint context to the database
 * hook. The event therefore records that a session ended, not which action caused
 * it, and never records the session token.
 */
export function resolveSessionEndedAudit(userId: string | null | undefined): AuthAuditEntry | null {
  if (!userId) {
    return null;
  }

  return {
    userId,
    action: 'auth.session_ended',
    metadata: {},
  };
}

/**
 * Writes a session-ended event best-effort.
 *
 * The session row is already deleted by the time this runs. An audit failure must
 * not turn a completed sign-out or revocation into a failed request.
 */
export async function auditSessionEnded(
  userId: string | null | undefined,
  write: (entry: AuthAuditEntry) => Promise<void>,
): Promise<void> {
  const entry = resolveSessionEndedAudit(userId);
  if (!entry) {
    return;
  }

  try {
    await write(entry);
  } catch (error) {
    console.error('Authentication audit write failed.', {
      action: entry.action,
      path: '/session-deleted',
      message: error instanceof Error ? error.message : 'unknown error',
    });
  }
}

/**
 * Best-effort audit wrapper for a Better Auth after-hook.
 *
 * A completed authentication change must not be turned into a failed request
 * because the audit insert is unavailable. The failure is logged without any
 * credential material.
 */
export async function auditAuthRequest(
  input: AuthAuditInput,
  write: (entry: AuthAuditEntry) => Promise<void>,
): Promise<AuthAuditEntry | null> {
  const entry = resolveAuthAudit(input) ?? resolveSignInFailureAudit(input);
  if (!entry) {
    return null;
  }

  try {
    await write(entry);
  } catch (error) {
    console.error('Authentication audit write failed.', {
      action: entry.action,
      path: input.path,
      message: error instanceof Error ? error.message : 'unknown error',
    });
  }

  return entry;
}
