import { ValidationPipe, type INestApplication } from '@nestjs/common';
import type { ApiEnv } from '@kuroha/contracts';
import helmet from 'helmet';

import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { noStoreMiddleware } from './common/no-store.middleware';
import { requestIdMiddleware } from './common/request-id.middleware';

export function configureApp(app: INestApplication, env: ApiEnv): void {
  app.setGlobalPrefix('api/v1');

  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use('/api/v1/auth', noStoreMiddleware);
  app.use('/api/v1/users', noStoreMiddleware);
  app.useGlobalFilters(new AllExceptionsFilter());

  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Request-ID'],
    exposedHeaders: ['X-Request-ID'],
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
