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
      AUTH_INTERNAL_URL: 'http://localhost:3000/api/auth',
      DATABASE_URL: 'postgresql://localhost/kuroha',
      MEDIA_STORAGE_DIR: 'var/media',
    });
  });

  it('coerces PORT from a string', () => {
    expect(
      apiEnvSchema.parse({ DATABASE_URL: 'postgresql://localhost/kuroha', PORT: '4000' }).PORT,
    ).toBe(4000);
  });
});
