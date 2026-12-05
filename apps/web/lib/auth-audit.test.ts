import { describe, expect, it, vi } from 'vitest';

import {
  auditAuthRequest,
  auditEmailVerification,
  auditPasswordReset,
  auditSessionEnded,
  auditStepUpRevocation,
  recordAuthAudit,
  resolveAuthAudit,
  resolveEmailVerificationAudit,
  resolvePasswordResetAudit,
  resolveSessionEndedAudit,
  resolveSignInFailureAudit,
  resolveStepUpRevocationAudit,
} from './auth-audit';

const USER_ID = '11111111-1111-4111-8111-111111111111';

function fakeDatabase(failOn?: string) {
  const query = vi.fn(async (text: string, _values?: unknown[]) => {
    if (failOn && text.includes(failOn)) {
      throw new Error('database unavailable');
    }
    return {};
  });
  const release = vi.fn();
  const connect = vi.fn(async () => ({ query, release }));

  return {
    database: { connect } as unknown as Parameters<typeof recordAuthAudit>[1],
    connect,
    query,
    release,
  };
}

describe('resolveAuthAudit', () => {
  it('maps a successful MFA enrolment start without returning secrets', () => {
    expect(
      resolveAuthAudit({
        path: '/two-factor/enable',
        userId: USER_ID,
        returned: { method: 'totp', totpURI: 'otpauth://secret', backupCodes: ['AAAAA-BBBBB'] },
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.mfa_enrolment_started',
      metadata: { method: 'totp' },
    });
  });

  it('records MFA as enabled only when verification flips it on', () => {
    expect(
      resolveAuthAudit({
        path: '/two-factor/verify-totp',
        userId: USER_ID,
        returned: { user: { twoFactorEnabled: true } },
        previousTwoFactorEnabled: false,
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.mfa_enabled',
      metadata: { method: 'totp' },
    });

    expect(
      resolveAuthAudit({
        path: '/two-factor/verify-totp',
        userId: USER_ID,
        returned: { user: { twoFactorEnabled: true } },
        previousTwoFactorEnabled: true,
      }),
    ).toBeNull();
  });

  it('records a completed TOTP sign-in as a sign-in, not an enrolment', () => {
    expect(
      resolveAuthAudit({
        path: '/two-factor/verify-totp',
        userId: null,
        newSessionUserId: USER_ID,
        returned: { token: 'session-token', user: { id: USER_ID, twoFactorEnabled: true } },
        previousTwoFactorEnabled: null,
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.signed_in',
      metadata: { method: 'totp' },
    });
  });

  it('records a completed backup-code sign-in', () => {
    expect(
      resolveAuthAudit({
        path: '/two-factor/verify-backup-code',
        userId: null,
        newSessionUserId: USER_ID,
        returned: { token: 'session-token', user: { id: USER_ID, twoFactorEnabled: true } },
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.signed_in',
      metadata: { method: 'backup-code' },
    });
  });

  it('skips a second-factor verification that creates no new session', () => {
    expect(
      resolveAuthAudit({
        path: '/two-factor/verify-totp',
        userId: USER_ID,
        newSessionUserId: USER_ID,
        returned: { user: { twoFactorEnabled: true } },
        previousTwoFactorEnabled: true,
      }),
    ).toBeNull();

    expect(
      resolveAuthAudit({
        path: '/two-factor/verify-backup-code',
        userId: USER_ID,
        newSessionUserId: USER_ID,
        returned: { token: 'session-token' },
      }),
    ).toBeNull();

    expect(
      resolveAuthAudit({
        path: '/two-factor/verify-backup-code',
        userId: null,
        newSessionUserId: null,
        returned: new Error('invalid code'),
      }),
    ).toBeNull();
  });

  it('records the backup-code replacement count but not the codes', () => {
    expect(
      resolveAuthAudit({
        path: '/two-factor/generate-backup-codes',
        userId: USER_ID,
        returned: { status: true, backupCodes: ['AAAAA-BBBBB', 'CCCCC-DDDDD'] },
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.backup_codes_regenerated',
      metadata: { method: 'totp', count: 2 },
    });
  });

  it('maps passkey registration and removal', () => {
    expect(
      resolveAuthAudit({
        path: '/passkey/verify-registration',
        userId: USER_ID,
        returned: { verified: true },
      })?.action,
    ).toBe('auth.passkey_added');

    expect(
      resolveAuthAudit({
        path: '/passkey/delete-passkey',
        userId: USER_ID,
        returned: { status: true },
      })?.action,
    ).toBe('auth.passkey_removed');
  });

  it('records successful password and passkey sign-ins without session tokens', () => {
    expect(
      resolveAuthAudit({
        path: '/sign-in/email',
        userId: null,
        returned: {
          token: 'session-token',
          user: { id: USER_ID, email: 'person@example.test' },
        },
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.signed_in',
      metadata: { method: 'password' },
    });

    expect(
      resolveAuthAudit({
        path: '/passkey/verify-authentication',
        userId: null,
        returned: {
          session: { token: 'session-token' },
          user: { id: USER_ID, email: 'person@example.test' },
        },
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.signed_in',
      metadata: { method: 'passkey' },
    });
  });

  it('skips a sign-in that still needs a second factor', () => {
    expect(
      resolveAuthAudit({
        path: '/sign-in/email',
        userId: null,
        returned: { twoFactorRedirect: true, twoFactorMethods: ['totp'] },
      }),
    ).toBeNull();
  });

  it('records an OIDC sign-in from the callback session despite the redirect', () => {
    expect(
      resolveAuthAudit({
        path: '/callback/oidc',
        userId: null,
        newSessionUserId: USER_ID,
        returned: new Error('redirect'),
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.signed_in',
      metadata: { method: 'oidc', provider: 'oidc' },
    });

    expect(
      resolveAuthAudit({
        path: '/callback/company-sso',
        newSessionUserId: USER_ID,
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.signed_in',
      metadata: { method: 'oidc', provider: 'company-sso' },
    });
  });

  it('skips an OIDC callback that did not establish a session', () => {
    expect(
      resolveAuthAudit({
        path: '/callback/oidc',
        newSessionUserId: null,
        returned: new Error('access denied'),
      }),
    ).toBeNull();

    expect(resolveAuthAudit({ path: '/callback/oidc' })).toBeNull();
  });

  it('records a password change for the authenticated user', () => {
    expect(
      resolveAuthAudit({
        path: '/change-password',
        userId: USER_ID,
        returned: { status: true, user: { id: USER_ID } },
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.password_changed',
      metadata: { method: 'password' },
    });
  });

  it('skips failed, anonymous, and unmapped requests', () => {
    expect(
      resolveAuthAudit({
        path: '/two-factor/disable',
        userId: USER_ID,
        returned: new Error('invalid password'),
      }),
    ).toBeNull();

    expect(
      resolveAuthAudit({
        path: '/two-factor/disable',
        userId: null,
        returned: { status: true },
      }),
    ).toBeNull();

    expect(
      resolveAuthAudit({
        path: '/update-user',
        userId: USER_ID,
        returned: { status: true },
      }),
    ).toBeNull();

    expect(
      resolveAuthAudit({
        path: '/sign-in/email',
        userId: null,
        returned: new Error('invalid credentials'),
      }),
    ).toBeNull();
  });

  it('records a failed password sign-in only for a resolved known account', () => {
    expect(
      resolveSignInFailureAudit({
        path: '/sign-in/email',
        userId: null,
        resolvedUserId: USER_ID,
        returned: new Error('Invalid email or password'),
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.sign_in_failed',
      metadata: { method: 'password', reason: 'invalid_credentials' },
    });

    expect(
      resolveSignInFailureAudit({
        path: '/sign-in/email',
        userId: null,
        resolvedUserId: null,
        returned: new Error('Invalid email or password'),
      }),
    ).toBeNull();
  });

  it('records failed second-factor sign-ins without codes or secrets', () => {
    expect(
      resolveSignInFailureAudit({
        path: '/two-factor/verify-totp',
        userId: USER_ID,
        returned: { status: 401, message: 'Invalid two factor authentication' },
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.sign_in_failed',
      metadata: { method: 'totp', reason: 'invalid_code' },
    });

    expect(
      resolveSignInFailureAudit({
        path: '/two-factor/verify-backup-code',
        userId: USER_ID,
        returned: { status: 429, message: 'Too many requests' },
      }),
    ).toEqual({
      userId: USER_ID,
      action: 'auth.sign_in_failed',
      metadata: { method: 'backup-code', reason: 'rate_limited' },
    });
  });

  it('does not record a two-factor redirect as a failed sign-in', () => {
    expect(
      resolveSignInFailureAudit({
        path: '/sign-in/email',
        userId: null,
        resolvedUserId: USER_ID,
        returned: { twoFactorRedirect: true },
      }),
    ).toBeNull();
  });
});

describe('resolvePasswordResetAudit', () => {
  it('records a completed password reset without the reset token', () => {
    expect(resolvePasswordResetAudit(USER_ID)).toEqual({
      userId: USER_ID,
      action: 'auth.password_reset',
      metadata: {},
    });
  });

  it('skips a reset without a resolved account', () => {
    expect(resolvePasswordResetAudit(null)).toBeNull();
    expect(resolvePasswordResetAudit(undefined)).toBeNull();
  });
});

describe('auditPasswordReset', () => {
  it('writes a best-effort event and swallows a writer failure', async () => {
    const write = vi.fn(async () => undefined);
    const entry = await auditPasswordReset(USER_ID, write);
    expect(entry).toEqual({
      userId: USER_ID,
      action: 'auth.password_reset',
      metadata: {},
    });
    expect(write).toHaveBeenCalledWith({
      userId: USER_ID,
      action: 'auth.password_reset',
      metadata: {},
    });

    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const failed = await auditPasswordReset(USER_ID, async () => {
        throw new Error('audit warehouse offline');
      });
      expect(failed).toEqual({
        userId: USER_ID,
        action: 'auth.password_reset',
        metadata: {},
      });
      expect(log).toHaveBeenCalledWith('Authentication audit write failed.', {
        action: 'auth.password_reset',
        path: '/reset-password',
        message: 'audit warehouse offline',
      });
    } finally {
      log.mockRestore();
    }
  });
});

describe('resolveEmailVerificationAudit', () => {
  it('records a completed email verification without the token', () => {
    expect(resolveEmailVerificationAudit(USER_ID)).toEqual({
      userId: USER_ID,
      action: 'auth.email_verified',
      metadata: {},
    });
  });

  it('skips verification without a resolved account', () => {
    expect(resolveEmailVerificationAudit(null)).toBeNull();
    expect(resolveEmailVerificationAudit(undefined)).toBeNull();
  });
});

describe('auditEmailVerification', () => {
  it('writes a best-effort event and swallows a writer failure', async () => {
    const write = vi.fn(async () => undefined);
    const entry = await auditEmailVerification(USER_ID, write);
    expect(entry).toEqual({
      userId: USER_ID,
      action: 'auth.email_verified',
      metadata: {},
    });
    expect(write).toHaveBeenCalledWith({
      userId: USER_ID,
      action: 'auth.email_verified',
      metadata: {},
    });

    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const failed = await auditEmailVerification(USER_ID, async () => {
        throw new Error('audit warehouse offline');
      });
      expect(failed).toEqual({
        userId: USER_ID,
        action: 'auth.email_verified',
        metadata: {},
      });
      expect(log).toHaveBeenCalledWith('Authentication audit write failed.', {
        action: 'auth.email_verified',
        path: '/verify-email',
        message: 'audit warehouse offline',
      });
    } finally {
      log.mockRestore();
    }
  });
});

describe('resolveStepUpRevocationAudit', () => {
  it('records the reason and the number of removed grants', () => {
    expect(resolveStepUpRevocationAudit(USER_ID, 'auth.password_changed', 3)).toEqual({
      userId: USER_ID,
      action: 'auth.step_up_revoked',
      metadata: { reason: 'auth.password_changed', count: 3 },
    });
  });

  it('skips a revocation without a user', () => {
    expect(resolveStepUpRevocationAudit(null, 'auth.password_changed', 1)).toBeNull();
    expect(resolveStepUpRevocationAudit(undefined, 'auth.password_changed', 1)).toBeNull();
  });
});

describe('auditStepUpRevocation', () => {
  it('writes a best-effort event and swallows a writer failure', async () => {
    const write = vi.fn(async () => undefined);
    const entry = await auditStepUpRevocation(USER_ID, 'auth.password_changed', 2, write);
    expect(entry).toEqual({
      userId: USER_ID,
      action: 'auth.step_up_revoked',
      metadata: { reason: 'auth.password_changed', count: 2 },
    });
    expect(write).toHaveBeenCalledWith(entry);

    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const failed = await auditStepUpRevocation(USER_ID, 'auth.password_changed', 2, async () => {
        throw new Error('audit warehouse offline');
      });
      expect(failed).toEqual(entry);
      expect(log).toHaveBeenCalledWith('Authentication audit write failed.', {
        action: 'auth.step_up_revoked',
        path: '/step-up-grants-revoked',
        message: 'audit warehouse offline',
      });
    } finally {
      log.mockRestore();
    }
  });
});

describe('recordAuthAudit', () => {
  it('writes the actor-scoped audit row in one transaction', async () => {
    const { database, query, release } = fakeDatabase();

    await recordAuthAudit(
      {
        userId: USER_ID,
        action: 'auth.mfa_disabled',
        metadata: { method: 'totp' },
      },
      database,
    );

    expect(query.mock.calls.map(([text]) => text)).toEqual([
      'begin',
      "select set_config('app.user_id', $1, true)",
      expect.stringContaining('insert into audit_events'),
      'commit',
    ]);
    expect(query.mock.calls[1]?.[1]).toEqual([USER_ID]);
    expect(query.mock.calls[2]?.[1]).toEqual([
      USER_ID,
      'auth.mfa_disabled',
      JSON.stringify({ method: 'totp' }),
    ]);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('rolls back and releases the connection when the insert fails', async () => {
    const { database, query, release } = fakeDatabase('insert into audit_events');

    await expect(
      recordAuthAudit(
        {
          userId: USER_ID,
          action: 'auth.mfa_disabled',
          metadata: { method: 'totp' },
        },
        database,
      ),
    ).rejects.toThrow('database unavailable');

    expect(query.mock.calls.map(([text]) => text)).toContain('rollback');
    expect(release).toHaveBeenCalledTimes(1);
  });
});

describe('resolveSessionEndedAudit', () => {
  it('records that a session ended without any token or cause', () => {
    expect(resolveSessionEndedAudit(USER_ID)).toEqual({
      userId: USER_ID,
      action: 'auth.session_ended',
      metadata: {},
    });
  });

  it('skips a session without a user', () => {
    expect(resolveSessionEndedAudit(null)).toBeNull();
    expect(resolveSessionEndedAudit(undefined)).toBeNull();
  });
});

describe('auditSessionEnded', () => {
  it('writes a best-effort event and swallows a writer failure', async () => {
    const write = vi.fn(async () => undefined);
    await auditSessionEnded(USER_ID, write);
    expect(write).toHaveBeenCalledWith({
      userId: USER_ID,
      action: 'auth.session_ended',
      metadata: {},
    });

    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      await expect(
        auditSessionEnded(USER_ID, async () => {
          throw new Error('audit warehouse offline');
        }),
      ).resolves.toBeUndefined();
      expect(log).toHaveBeenCalledWith('Authentication audit write failed.', {
        action: 'auth.session_ended',
        path: '/session-deleted',
        message: 'audit warehouse offline',
      });
    } finally {
      log.mockRestore();
    }
  });
});

describe('auditAuthRequest', () => {
  it('does not write for a failed request', async () => {
    const write = vi.fn(async () => undefined);

    await expect(
      auditAuthRequest(
        {
          path: '/two-factor/disable',
          userId: USER_ID,
          returned: new Error('invalid password'),
        },
        write,
      ),
    ).resolves.toBeNull();

    expect(write).not.toHaveBeenCalled();
  });

  it('logs and swallows an audit write failure', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const write = vi.fn(async () => {
      throw new Error('audit warehouse offline');
    });

    await expect(
      auditAuthRequest(
        {
          path: '/two-factor/disable',
          userId: USER_ID,
          returned: { status: true },
        },
        write,
      ),
    ).resolves.toEqual({
      userId: USER_ID,
      action: 'auth.mfa_disabled',
      metadata: { method: 'totp' },
    });

    expect(log).toHaveBeenCalledWith('Authentication audit write failed.', {
      action: 'auth.mfa_disabled',
      path: '/two-factor/disable',
      message: 'audit warehouse offline',
    });
    log.mockRestore();
  });
});
