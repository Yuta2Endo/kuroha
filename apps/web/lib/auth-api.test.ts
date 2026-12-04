import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  generateBackupCodes: vi.fn(),
  revokeOtherSessions: vi.fn(),
}));

vi.mock('./auth-client', () => ({
  authClient: {
    revokeOtherSessions: mocks.revokeOtherSessions,
    twoFactor: {
      generateBackupCodes: mocks.generateBackupCodes,
    },
  },
}));

import { AuthApiError, regenerateBackupCodes, revokeOtherSessions } from './auth-api';

describe('regenerateBackupCodes', () => {
  beforeEach(() => {
    mocks.generateBackupCodes.mockReset();
  });

  it('forwards the password and returns the replacement codes', async () => {
    mocks.generateBackupCodes.mockResolvedValue({
      data: { status: true, backupCodes: ['AAAAA-BBBBB', 'CCCCC-DDDDD'] },
      error: null,
    });

    await expect(regenerateBackupCodes('correct horse battery staple')).resolves.toEqual([
      'AAAAA-BBBBB',
      'CCCCC-DDDDD',
    ]);
    expect(mocks.generateBackupCodes).toHaveBeenCalledWith({
      password: 'correct horse battery staple',
    });
  });

  it('raises the Better Auth error with its code', async () => {
    mocks.generateBackupCodes.mockResolvedValue({
      data: null,
      error: { message: 'Invalid password', code: 'INVALID_PASSWORD' },
    });

    const caught = await regenerateBackupCodes('wrong password').catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(AuthApiError);
    expect(caught).toMatchObject({
      name: 'AuthApiError',
      message: 'Invalid password',
      code: 'INVALID_PASSWORD',
    });
  });

  it('returns an empty list when the response has no codes', async () => {
    mocks.generateBackupCodes.mockResolvedValue({
      data: { status: true },
      error: null,
    });

    await expect(regenerateBackupCodes('password')).resolves.toEqual([]);
  });
});

describe('revokeOtherSessions', () => {
  beforeEach(() => {
    mocks.revokeOtherSessions.mockReset();
  });

  it('revokes every session except the current one', async () => {
    mocks.revokeOtherSessions.mockResolvedValue({ data: { status: true }, error: null });

    await expect(revokeOtherSessions()).resolves.toBeUndefined();
    expect(mocks.revokeOtherSessions).toHaveBeenCalledWith();
  });

  it('raises the Better Auth error with its code', async () => {
    mocks.revokeOtherSessions.mockResolvedValue({
      data: null,
      error: { message: 'Session service unavailable', code: 'SERVICE_UNAVAILABLE' },
    });

    const caught = await revokeOtherSessions().catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(AuthApiError);
    expect(caught).toMatchObject({
      name: 'AuthApiError',
      message: 'Session service unavailable',
      code: 'SERVICE_UNAVAILABLE',
    });
  });
});
