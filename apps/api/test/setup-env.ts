process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.WEB_ORIGIN = 'http://localhost:3000';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://kuroha:kuroha_local_dev@localhost:5432/kuroha_test';
process.env.COOKIE_SECURE = 'false';
process.env.AUTH_DEV_EXPOSE_TOKENS = 'true';
process.env.SESSION_TTL_DAYS = '30';
process.env.AUTH_RATE_LIMIT_MAX = '10';
process.env.AUTH_RATE_LIMIT_WINDOW_SECONDS = '900';
