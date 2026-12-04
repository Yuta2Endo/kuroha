import { apiEnvSchema, type ApiEnv } from '@kuroha/contracts';

export function loadApiEnv(source: NodeJS.ProcessEnv = process.env): ApiEnv {
  const result = apiEnvSchema.safeParse(source);

  if (!result.success) {
    throw new Error(`Invalid API environment: ${result.error.message}`);
  }

  return result.data;
}
