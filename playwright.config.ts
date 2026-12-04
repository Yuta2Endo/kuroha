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
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  timeout: 60_000,
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
    },
  ],
  // Always start dedicated servers against kuroha_test. Reusing a developer's
  // running server would point the API at the development database and produce
  // misleading failures (for example a foreign-key error on Wiki creation).
  webServer: [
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
        AUTH_GENERAL_RATE_LIMIT_MAX: '100000',
      },
    },
  ],
});
