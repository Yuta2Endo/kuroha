import { describe, expect, it, vi } from 'vitest';

import type { AuthAuditEntry } from './auth-audit';
import {
  revokeStepUpGrantsForAuthEntry,
  revokeStepUpGrantsForUser,
  shouldRevokeStepUpGrants,
} from './step-up-grants';

const USER_ID = '11111111-1111-4111-8111-111111111111';

function fakeDatabase(failOn?: string) {
  const query = vi.fn(async (text: string, _values?: unknown[]) => {
    if (failOn && text.includes(failOn)) {
      throw new Error('database unavailable');
    }
    return text.startsWith('delete from step_up_grants') ? { rowCount: 2 } : {};
  });
  const release = vi.fn();
  const connect = vi.fn(async () => ({ query, release }));

  return {
    database: { connect } as unknown as Parameters<typeof revokeStepUpGrantsForUser>[1],
    connect,
    query,
    release,
  };
}

function entry(action: AuthAuditEntry['action']): AuthAuditEntry {
  return { userId: USER_ID, action, metadata: {} };
}

describe('shouldRevokeStepUpGrants', () => {
  it('revokes for credential changes and factor removals', () => {
    expect(shouldRevokeStepUpGrants('auth.password_changed')).toBe(true);
    expect(shouldRevokeStepUpGrants('auth.password_reset')).toBe(true);
    expect(shouldRevokeStepUpGrants('auth.mfa_disabled')).toBe(true);
    expect(shouldRevokeStepUpGrants('auth.passkey_removed')).toBe(true);
    expect(shouldRevokeStepUpGrants('auth.backup_codes_regenerated')).toBe(true);
  });

  it('does not revoke for sign-ins or strengthening actions', () => {
    expect(shouldRevokeStepUpGrants('auth.signed_in')).toBe(false);
    expect(shouldRevokeStepUpGrants('auth.mfa_enabled')).toBe(false);
    expect(shouldRevokeStepUpGrants('auth.passkey_added')).toBe(false);
  });
});

describe('revokeStepUpGrantsForAuthEntry', () => {
  it('does not touch grants for an unrelated action', async () => {
    const revoke = vi.fn(async () => 1);

    await expect(revokeStepUpGrantsForAuthEntry(entry('auth.signed_in'), revoke)).resolves.toBe(0);
    expect(revoke).not.toHaveBeenCalled();
  });

  it('revokes every grant for the actor', async () => {
    const revoke = vi.fn(async () => 3);

    await expect(
      revokeStepUpGrantsForAuthEntry(entry('auth.password_changed'), revoke),
    ).resolves.toBe(3);
    expect(revoke).toHaveBeenCalledWith(USER_ID);
  });

  it('logs and swallows a revocation failure', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const revoke = vi.fn(async () => {
      throw new Error('database unavailable');
    });

    try {
      await expect(
        revokeStepUpGrantsForAuthEntry(entry('auth.mfa_disabled'), revoke),
      ).resolves.toBe(0);
      expect(log).toHaveBeenCalledWith('Step-up grant revocation failed.', {
        action: 'auth.mfa_disabled',
        message: 'database unavailable',
      });
    } finally {
      log.mockRestore();
    }
  });
});

describe('revokeStepUpGrantsForUser', () => {
  it('deletes the user grants and passkey challenges in an actor-scoped transaction', async () => {
    const { database, query, release } = fakeDatabase();

    await expect(revokeStepUpGrantsForUser(USER_ID, database)).resolves.toBe(2);

    expect(query.mock.calls.map(([text]) => text)).toEqual([
      'begin',
      "select set_config('app.user_id', $1, true)",
      'delete from step_up_grants where user_id = $1',
      'delete from step_up_passkey_challenges where user_id = $1',
      'commit',
    ]);
    expect(query.mock.calls[1]?.[1]).toEqual([USER_ID]);
    expect(query.mock.calls[2]?.[1]).toEqual([USER_ID]);
    expect(query.mock.calls[3]?.[1]).toEqual([USER_ID]);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('rolls back, releases the connection, and rethrows a delete failure', async () => {
    const { database, query, release } = fakeDatabase('delete from step_up_grants');

    await expect(revokeStepUpGrantsForUser(USER_ID, database)).rejects.toThrow(
      'database unavailable',
    );

    expect(query.mock.calls.map(([text]) => text)).toContain('rollback');
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('rolls back when the passkey challenge delete fails', async () => {
    const { database, query, release } = fakeDatabase('delete from step_up_passkey_challenges');

    await expect(revokeStepUpGrantsForUser(USER_ID, database)).rejects.toThrow(
      'database unavailable',
    );

    expect(query.mock.calls.map(([text]) => text)).toContain('rollback');
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('treats a missing row count as zero', async () => {
    const query = vi.fn(async (text: string) =>
      text.startsWith('delete from step_up_grants') ? {} : {},
    );
    const release = vi.fn();
    const database = {
      connect: vi.fn(async () => ({ query, release })),
    } as unknown as Parameters<typeof revokeStepUpGrantsForUser>[1];

    await expect(revokeStepUpGrantsForUser(USER_ID, database)).resolves.toBe(0);
  });
});
