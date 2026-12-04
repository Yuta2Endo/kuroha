import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { loadApiEnv } from '../src/env';

describe('Observability protections (e2e)', () => {
  let app: INestApplication;
  const token = 'observability-test-token-123456';

  beforeAll(async () => {
    process.env.METRICS_TOKEN = token;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, loadApiEnv());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    delete process.env.METRICS_TOKEN;
  });

  it('requires the configured metrics token', async () => {
    const denied = await request(app.getHttpServer()).get('/api/v1/metrics').expect(401);
    expect(denied.body.error.code).toBe('METRICS_UNAUTHORIZED');

    const allowed = await request(app.getHttpServer())
      .get('/api/v1/metrics')
      .set('authorization', `Bearer ${token}`)
      .expect(200);
    expect(allowed.headers['content-type']).toContain('text/plain');
    expect(allowed.text).toContain('kuroha_http_requests_total');
  });
});
