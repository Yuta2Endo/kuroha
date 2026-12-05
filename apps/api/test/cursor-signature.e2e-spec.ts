import {
  resolveCursorSecrets,
  signCursorPayload,
  verifyCursorSignature,
} from '../src/common/cursor-signature';

const CURRENT = 'current-cursor-secret-for-tests';
const PREVIOUS = 'previous-cursor-secret-for-tests';

function env(overrides: Partial<Record<string, string | undefined>> = {}) {
  return {
    NODE_ENV: 'test',
    CURSOR_HMAC_SECRET: CURRENT,
    CURSOR_HMAC_SECRET_PREVIOUS: undefined,
    ...overrides,
  } as Parameters<typeof resolveCursorSecrets>[0];
}

describe('cursor signatures', () => {
  it('accepts a signature made with the current secret', () => {
    const signature = signCursorPayload('payload', CURRENT);
    expect(verifyCursorSignature('payload', signature, [CURRENT])).toBe(true);
  });

  it('rejects a changed payload or signature', () => {
    const signature = signCursorPayload('payload', CURRENT);
    expect(verifyCursorSignature('payload-changed', signature, [CURRENT])).toBe(false);
    expect(verifyCursorSignature('payload', `${signature.slice(0, -1)}A`, [CURRENT])).toBe(false);
  });

  it('accepts a signature made with the previous secret during rotation', () => {
    const signature = signCursorPayload('payload', PREVIOUS);
    expect(verifyCursorSignature('payload', signature, [CURRENT, PREVIOUS])).toBe(true);
  });

  it('rejects a signature made with an unrelated secret', () => {
    const signature = signCursorPayload('payload', 'another-secret-entirely');
    expect(verifyCursorSignature('payload', signature, [CURRENT, PREVIOUS])).toBe(false);
  });
});

describe('resolveCursorSecrets', () => {
  it('uses the configured secret and the previous one', () => {
    expect(resolveCursorSecrets(env({ CURSOR_HMAC_SECRET_PREVIOUS: PREVIOUS }))).toEqual([
      CURRENT,
      PREVIOUS,
    ]);
  });

  it('falls back to the development secret outside production', () => {
    expect(resolveCursorSecrets(env({ CURSOR_HMAC_SECRET: undefined }))).toHaveLength(1);
  });

  it('refuses to start without a secret in production', () => {
    expect(() =>
      resolveCursorSecrets(env({ NODE_ENV: 'production', CURSOR_HMAC_SECRET: undefined })),
    ).toThrow('CURSOR_HMAC_SECRET is required.');
  });
});
