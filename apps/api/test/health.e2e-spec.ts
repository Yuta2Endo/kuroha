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
    configureApp(
      app,
      loadApiEnv({
        NODE_ENV: 'test',
        PORT: '3001',
        WEB_ORIGIN: 'http://localhost:3000',
      }),
    );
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

  it('returns 404 for an unknown API route', async () => {
    await request(app.getHttpServer()).get('/api/v1/unknown').expect(404);
  });
});
