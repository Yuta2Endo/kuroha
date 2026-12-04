import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { loadApiEnv } from './env';

async function bootstrap() {
  try {
    process.loadEnvFile();
  } catch {
    // Environment variables may be supplied by the shell or CI.
  }

  const env = loadApiEnv();
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  configureApp(app, env);

  await app.listen(env.PORT);
  console.log(`KUROHA API listening on http://localhost:${env.PORT}/api/v1`);
}

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown startup error';
  console.error(`KUROHA API failed to start: ${message}`);
  process.exitCode = 1;
});
