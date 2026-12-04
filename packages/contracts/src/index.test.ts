import { describe, expect, it } from 'vitest';

import { apiEnvSchema, healthResponseSchema } from './index';

describe('healthResponseSchema', () => {
  it('accepts a valid health response', () => {
    const parsed = healthResponseSchema.parse({
      status: 'ok',
      service: 'kuroha-api',
      version: '0.1.0',
    });

    expect(parsed).toEqual({
      status: 'ok',
      service: 'kuroha-api',
      version: '0.1.0',
    });
  });

  it('rejects an unexpected service name', () => {
    expect(() =>
      healthResponseSchema.parse({ status: 'ok', service: 'other', version: '0.1.0' }),
    ).toThrow();
  });
});

describe('apiEnvSchema', () => {
  it('applies safe development defaults', () => {
    expect(apiEnvSchema.parse({ DATABASE_URL: 'postgresql://localhost/kuroha' })).toEqual({
      NODE_ENV: 'development',
      PORT: 3001,
      WEB_ORIGIN: 'http://localhost:3000',
      DATABASE_URL: 'postgresql://localhost/kuroha',
      COOKIE_SECURE: false,
      AUTH_DEV_EXPOSE_TOKENS: false,
      SESSION_TTL_DAYS: 30,
      AUTH_RATE_LIMIT_MAX: 10,
      AUTH_RATE_LIMIT_WINDOW_SECONDS: 900,
      AUTH_REGISTER_RATE_LIMIT_MAX: 5,
      AUTH_RECOVERY_RATE_LIMIT_MAX: 5,
    });
  });

  it('coerces PORT from a string', () => {
    expect(
      apiEnvSchema.parse({ DATABASE_URL: 'postgresql://localhost/kuroha', PORT: '4000' }).PORT,
    ).toBe(4000);
  });
});
