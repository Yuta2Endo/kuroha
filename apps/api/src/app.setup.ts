import { ValidationPipe, type INestApplication } from '@nestjs/common';
import type { ApiEnv } from '@kuroha/contracts';
import express from 'express';
import helmet from 'helmet';

import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { httpObservabilityMiddleware } from './common/http-observability.middleware';
import { noStoreMiddleware } from './common/no-store.middleware';
import { createOriginGuardMiddleware } from './common/origin-guard.middleware';
import { requestIdMiddleware } from './common/request-id.middleware';

export function configureApp(app: INestApplication, env: ApiEnv): void {
  app.setGlobalPrefix('api/v1');

  const trustedOrigins = (env.TRUSTED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  app.use(requestIdMiddleware);
  app.use(httpObservabilityMiddleware);
  app.use(
    createOriginGuardMiddleware({
      allowedOrigins: [env.WEB_ORIGIN, ...trustedOrigins],
      allowLocalSubdomains: env.NODE_ENV !== 'production',
    }),
  );
  app.use('/api/v1/media/uploads', express.raw({ type: 'application/octet-stream', limit: '6mb' }));
  app.use(helmet());
  app.use('/api/v1/users', noStoreMiddleware);
  app.use('/api/v1/notifications', noStoreMiddleware);
  app.use('/api/v1/reports', noStoreMiddleware);
  app.use('/api/v1/wikis', noStoreMiddleware);
  app.use('/api/v1/platform', noStoreMiddleware);
  app.use('/api/v1/metrics', noStoreMiddleware);
  app.useGlobalFilters(new AllExceptionsFilter());

  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Request-ID'],
    exposedHeaders: ['X-Request-ID', 'Content-Disposition'],
    maxAge: 600,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.enableShutdownHooks();
}
