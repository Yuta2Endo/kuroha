import type { Pool } from 'pg';

import type { AuthAuditAction, AuthAuditEntry } from './auth-audit';

const GRANT_REVOKING_ACTIONS: ReadonlySet<AuthAuditAction> = new Set([
  'auth.password_changed',
  'auth.password_reset',
  'auth.mfa_disabled',
  'auth.passkey_removed',
  'auth.backup_codes_regenerated',
]);

export function shouldRevokeStepUpGrants(action: AuthAuditAction): boolean {
  return GRANT_REVOKING_ACTIONS.has(action);
}

/**
 * Deletes every step-up grant and in-flight passkey challenge owned by the
 * account.
 *
 * The web process has no request-scoped RLS context, so the actor is set for
 * this transaction only. Removing all grants is deliberate: a credential change
 * or removed factor must not leave another session with a confirmation that was
 * obtained before the change. Pending passkey challenges are discarded too, so
 * an assertion requested before the change cannot mint a fresh grant after it.
 */
export async function revokeStepUpGrantsForUser(
  userId: string,
  database: Pick<Pool, 'connect'>,
): Promise<number> {
  const client = await database.connect();

  try {
    await client.query('begin');
    await client.query("select set_config('app.user_id', $1, true)", [userId]);
    const result = await client.query('delete from step_up_grants where user_id = $1', [userId]);
    await client.query('delete from step_up_passkey_challenges where user_id = $1', [userId]);
    await client.query('commit');
    return result.rowCount ?? 0;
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
 * Revokes step-up grants after a credential change or removed factor.
 *
 * This is a best-effort side effect of an authentication operation that has
 * already succeeded. A database failure is logged and must not turn a completed
 * password change or factor removal into a failed request; the grant lifetime
 * still bounds the stale confirmation.
 */
export async function revokeStepUpGrantsForAuthEntry(
  entry: AuthAuditEntry,
  revoke: (userId: string) => Promise<number>,
): Promise<number> {
  if (!shouldRevokeStepUpGrants(entry.action)) {
    return 0;
  }

  try {
    return await revoke(entry.userId);
  } catch (error) {
    console.error('Step-up grant revocation failed.', {
      action: entry.action,
      message: error instanceof Error ? error.message : 'unknown error',
    });
    return 0;
  }
}
