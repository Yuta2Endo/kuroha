import { createHmac, timingSafeEqual } from 'node:crypto';

import type { ApiEnv } from '@kuroha/contracts';

const DEVELOPMENT_SECRET = 'kuroha-local-development-cursor-secret';

type CursorEnv = Pick<ApiEnv, 'NODE_ENV' | 'CURSOR_HMAC_SECRET' | 'CURSOR_HMAC_SECRET_PREVIOUS'>;

export function resolveCursorSecrets(env: CursorEnv): string[] {
  const current =
    env.CURSOR_HMAC_SECRET ?? (env.NODE_ENV === 'production' ? undefined : DEVELOPMENT_SECRET);

  if (!current) {
    throw new Error('CURSOR_HMAC_SECRET is required.');
  }

  return [current, env.CURSOR_HMAC_SECRET_PREVIOUS].filter((secret): secret is string =>
    Boolean(secret),
  );
}

export function signCursorPayload(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

export function verifyCursorSignature(
  payload: string,
  signature: string,
  secrets: string[],
): boolean {
  const provided = Buffer.from(signature, 'utf8');

  for (const secret of secrets) {
    const expected = Buffer.from(signCursorPayload(payload, secret), 'utf8');
    if (provided.length === expected.length && timingSafeEqual(provided, expected)) {
      return true;
    }
  }

  return false;
}
