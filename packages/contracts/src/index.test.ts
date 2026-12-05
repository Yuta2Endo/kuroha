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
      REQUIRE_PLATFORM_MFA: false,
      REQUIRE_WIKI_OWNER_MFA: false,
      REQUIRE_PLATFORM_STEP_UP: false,
      REQUIRE_WIKI_STEP_UP: false,
      STEP_UP_TTL_SECONDS: 600,
      PLATFORM_SESSION_MAX_AGE_SECONDS: 43_200,
      AUTH_SESSION_CACHE_TTL_SECONDS: 30,
      AUTH_SESSION_STALE_GRACE_SECONDS: 300,
      AUTH_SESSION_CACHE_MAX_ENTRIES: 2000,
    });
  });

  it('requires MFA, step-up flags, and a cursor secret in production', () => {
    const production = {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://localhost/kuroha',
      METRICS_TOKEN: 'a-production-metrics-token',
    };

    expect(() => apiEnvSchema.parse(production)).toThrow();

    expect(() => apiEnvSchema.parse({ ...production, REQUIRE_PLATFORM_MFA: 'true' })).toThrow();

    expect(() =>
      apiEnvSchema.parse({
        ...production,
        REQUIRE_PLATFORM_MFA: 'true',
        REQUIRE_WIKI_OWNER_MFA: 'true',
        REQUIRE_PLATFORM_STEP_UP: 'true',
        REQUIRE_WIKI_STEP_UP: 'true',
      }),
    ).toThrow();

    expect(
      apiEnvSchema.parse({
        ...production,
        CURSOR_HMAC_SECRET: 'a-production-cursor-signing-secret',
        REQUIRE_PLATFORM_MFA: 'true',
        REQUIRE_WIKI_OWNER_MFA: 'true',
        REQUIRE_PLATFORM_STEP_UP: 'true',
        REQUIRE_WIKI_STEP_UP: 'true',
      }),
    ).toMatchObject({
      CURSOR_HMAC_SECRET: 'a-production-cursor-signing-secret',
      REQUIRE_PLATFORM_MFA: true,
      REQUIRE_WIKI_OWNER_MFA: true,
      REQUIRE_PLATFORM_STEP_UP: true,
      REQUIRE_WIKI_STEP_UP: true,
    });
  });

  it('coerces PORT from a string', () => {
    expect(
      apiEnvSchema.parse({ DATABASE_URL: 'postgresql://localhost/kuroha', PORT: '4000' }).PORT,
    ).toBe(4000);
  });
});
