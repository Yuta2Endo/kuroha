import { defineConfig, devices } from '@playwright/test';

const appDatabaseUrl =
  process.env.TEST_APP_DATABASE_URL ??
  'postgresql://kuroha_app:kuroha_app_local_dev@localhost:5432/kuroha_test';

export default defineConfig({
  testDir: './apps/web/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  timeout: 60_000,
  projects: [
    {
      name: 'desktop-chromium',
      testIgnore: [/step-up-dialog\.spec\.ts$/, /visual\.spec\.ts$/],
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chromium',
      testIgnore: [/step-up-dialog\.spec\.ts$/, /visual\.spec\.ts$/],
      use: { ...devices['Pixel 7'] },
    },
    {
      // Visual regressions run on their own so the regular suites stay fast and
      // the screenshot baselines are easy to update.
      name: 'visual',
      testMatch: /visual\.spec\.ts$/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // The confirmation dialog only opens when the API enforces step-up, so it
      // runs against a separate server pair with the flags enabled.
      name: 'step-up-dialog',
      testMatch: /step-up-dialog\.spec\.ts$/,
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:3002' },
    },
    {
      name: 'step-up-dialog-mobile',
      testMatch: /step-up-dialog\.spec\.ts$/,
      use: { ...devices['Pixel 7'], baseURL: 'http://localhost:3002' },
    },
  ],
  // Always start dedicated servers against kuroha_test. Reusing a developer's
  // running server would point the API at the development database and produce
  // misleading failures (for example a foreign-key error on Wiki creation).
  // Set PLAYWRIGHT_EXTERNAL_SERVER=1 (with PLAYWRIGHT_BASE_URL) to reuse a
  // server you started yourself, for example when updating visual baselines.
  webServer: process.env.PLAYWRIGHT_EXTERNAL_SERVER
    ? undefined
    : [
        {
          command: 'pnpm --filter @kuroha/api dev',
          url: 'http://localhost:3001/api/v1/health',
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            DATABASE_URL: appDatabaseUrl,
            AUTH_DEV_EXPOSE_TOKENS: 'true',
            AUTH_RATE_LIMIT_MAX: '1000',
            AUTH_REGISTER_RATE_LIMIT_MAX: '1000',
            AUTH_RECOVERY_RATE_LIMIT_MAX: '1000',
          },
        },
        {
          command: 'pnpm --filter @kuroha/web dev',
          url: 'http://localhost:3000',
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            DATABASE_URL: appDatabaseUrl,
            BETTER_AUTH_SECRET: 'playwright-test-secret-at-least-32-characters-long',
            BETTER_AUTH_URL: 'http://localhost:3000',
            NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
            NEXT_PUBLIC_DEMO_MODE: 'true',
            AUTH_DEV_EXPOSE_TOKENS: 'true',
            AUTH_SIGNUP_RATE_LIMIT_MAX: '1000',
            AUTH_SIGNIN_RATE_LIMIT_MAX: '1000',
            AUTH_RESET_RATE_LIMIT_MAX: '1000',
            AUTH_TWO_FACTOR_RATE_LIMIT_MAX: '1000',
            AUTH_CHANGE_PASSWORD_RATE_LIMIT_MAX: '1000',
            AUTH_GENERAL_RATE_LIMIT_MAX: '100000',
          },
        },
        {
          // Step-up-enabled API for the confirmation dialog project. It shares the
          // test database but validates sessions against the second web server.
          command: 'pnpm --filter @kuroha/api dev',
          url: 'http://localhost:3003/api/v1/health',
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            PORT: '3003',
            DATABASE_URL: appDatabaseUrl,
            WEB_ORIGIN: 'http://localhost:3002',
            AUTH_INTERNAL_URL: 'http://localhost:3002/api/auth',
            REQUIRE_PLATFORM_STEP_UP: 'true',
            REQUIRE_WIKI_STEP_UP: 'true',
            AUTH_DEV_EXPOSE_TOKENS: 'true',
            AUTH_RATE_LIMIT_MAX: '1000',
            AUTH_REGISTER_RATE_LIMIT_MAX: '1000',
            AUTH_RECOVERY_RATE_LIMIT_MAX: '1000',
          },
        },
        {
          command: 'pnpm --filter @kuroha/web exec next dev --port 3002',
          url: 'http://localhost:3002',
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            NEXT_DIST_DIR: '.next-step-up',
            DATABASE_URL: appDatabaseUrl,
            BETTER_AUTH_SECRET: 'playwright-test-secret-at-least-32-characters-long',
            BETTER_AUTH_URL: 'http://localhost:3002',
            NEXT_PUBLIC_APP_URL: 'http://localhost:3002',
            NEXT_PUBLIC_API_BASE_URL: 'http://localhost:3003/api/v1',
            API_INTERNAL_URL: 'http://localhost:3003/api/v1',
            NEXT_PUBLIC_DEMO_MODE: 'true',
            AUTH_DEV_EXPOSE_TOKENS: 'true',
            AUTH_SIGNUP_RATE_LIMIT_MAX: '1000',
            AUTH_SIGNIN_RATE_LIMIT_MAX: '1000',
            AUTH_RESET_RATE_LIMIT_MAX: '1000',
            AUTH_TWO_FACTOR_RATE_LIMIT_MAX: '1000',
            AUTH_CHANGE_PASSWORD_RATE_LIMIT_MAX: '1000',
            AUTH_GENERAL_RATE_LIMIT_MAX: '100000',
          },
        },
      ],
});
