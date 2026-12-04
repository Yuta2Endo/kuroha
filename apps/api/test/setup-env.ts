process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.WEB_ORIGIN = 'http://localhost:3000';
process.env.AUTH_INTERNAL_URL = 'http://localhost:3000/api/auth';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://kuroha:kuroha_local_dev@localhost:5432/kuroha_test';
