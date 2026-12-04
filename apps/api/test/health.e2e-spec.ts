import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { loadApiEnv } from '../src/env';

describe('Health (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app, loadApiEnv());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns the shared contract', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(response.body).toEqual({
      status: 'ok',
      service: 'kuroha-api',
      version: '0.1.0',
    });
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('GET /api/v1/health/ready checks the database', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200);

    expect(response.body.status).toBe('ok');
    expect(response.body.checks.database).toBe('ok');
    expect(response.body.timestamp).toBeTruthy();
  });

  it('GET /api/v1/metrics exposes Prometheus text metrics', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    const response = await request(app.getHttpServer()).get('/api/v1/metrics').expect(200);

    expect(response.headers['content-type']).toContain('text/plain');
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(response.text).toContain('kuroha_http_requests_total');
    expect(response.text).toContain('kuroha_http_request_duration_seconds_bucket');
    expect(response.text).toContain('kuroha_process_uptime_seconds');
  });

  it('returns 404 for an unknown API route', async () => {
    await request(app.getHttpServer()).get('/api/v1/unknown').expect(404);
  });

  it('rejects unauthenticated access to /users/me', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);

    expect(response.body.error.code).toBe('UNAUTHENTICATED');
    expect(response.body.error.requestId).toBeTruthy();
  });
});
