import { randomUUID } from 'node:crypto';

import {
  UnauthorizedException,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { SessionGuard } from '../src/auth/session.guard';
import type { DatabaseService } from '../src/database/database.service';
import { trustedTestDatabase } from './test-database';
import { loadApiEnv } from '../src/env';

describe('Request origin protection (e2e)', () => {
  let app: INestApplication;
  let database: DatabaseService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(SessionGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          const userId = req.headers['x-test-user'];
          if (!userId || typeof userId !== 'string') {
            throw new UnauthorizedException({
              code: 'UNAUTHENTICATED',
              message: 'Test user header is required.',
            });
          }
          req.auth = {
            user: {
              id: userId,
              email: `${userId}@example.test`,
              displayName: 'Test User',
              locale: 'en',
              preferences: {},
              emailVerified: true,
              createdAt: new Date().toISOString(),
            },
            sessionId: randomUUID(),
            sessionToken: 'test-session-token',
          };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app, loadApiEnv());
    await app.init();
    database = trustedTestDatabase(app);
  });

  beforeEach(async () => {
    await database.query(`truncate table "user", auth_rate_limits restart identity cascade`);
  });

  afterAll(async () => {
    await app.close();
  });

  const feedback = {
    category: 'bug',
    message: 'Origin guard verification message.',
  };

  it('rejects unsafe requests from an untrusted Origin', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set('Origin', 'https://evil.example')
      .send(feedback)
      .expect(403);

    expect(response.body.error.code).toBe('CSRF_ORIGIN_REJECTED');
    expect(response.body.error.requestId).toBeTruthy();
  });

  it('rejects an invalid or non-HTTP Origin', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set('Origin', 'file://')
      .send(feedback)
      .expect(403);
  });

  it('accepts the configured portal Origin', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set('Origin', 'http://localhost:3000')
      .send(feedback)
      .expect(401);
  });

  it('accepts local Wiki subdomain origins outside production', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/feedback')
      .set('Origin', 'http://demo.localhost:3000')
      .send(feedback)
      .expect(401);
  });

  it('accepts requests without an Origin header', async () => {
    await request(app.getHttpServer()).post('/api/v1/feedback').send(feedback).expect(401);
  });

  it('does not apply the origin check to safe methods', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example');

    expect(response.status).toBe(200);
  });
});
