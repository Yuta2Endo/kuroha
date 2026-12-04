import { ValidationPipe, type INestApplication } from '@nestjs/common';
import type { ApiEnv } from '@kuroha/contracts';
import helmet from 'helmet';

export function configureApp(app: INestApplication, env: ApiEnv): void {
  app.setGlobalPrefix('api/v1');

  app.use(helmet());

  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: false,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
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
