process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.WEB_ORIGIN = 'http://localhost:3000';
process.env.AUTH_INTERNAL_URL = 'http://localhost:3000/api/auth';

// The application under test connects as the non-owner runtime role so RLS is
// enforced. Operator scripts and fixtures use the owner URL through
// MIGRATION_DATABASE_URL.
process.env.DATABASE_URL =
  process.env.TEST_APP_DATABASE_URL ??
  'postgresql://kuroha_app:kuroha_app_local_dev@localhost:5432/kuroha_test';
process.env.MIGRATION_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://kuroha:kuroha_local_dev@localhost:5432/kuroha_test';
