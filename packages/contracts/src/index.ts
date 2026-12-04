import { z } from 'zod';

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('kuroha-api'),
  version: z.string().min(1),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

const isoDateSchema = z.string().min(1);
export const apiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  WEB_ORIGIN: z.url().default('http://localhost:3000'),
  AUTH_INTERNAL_URL: z.url().default('http://localhost:3000/api/auth'),
  DATABASE_URL: z.string().min(1),
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;

export const publicUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  displayName: z.string().min(1),
  locale: z.string().min(2),
  preferences: z.record(z.string(), z.unknown()),
  emailVerified: z.boolean(),
  createdAt: isoDateSchema,
});

export type PublicUser = z.infer<typeof publicUserSchema>;

export const authSessionSchema = z.object({
  id: z.uuid(),
  createdAt: isoDateSchema,
  lastSeenAt: isoDateSchema,
  expiresAt: isoDateSchema,
  userAgent: z.string().nullable(),
  current: z.boolean(),
});

export type AuthSession = z.infer<typeof authSessionSchema>;

export const csrfResponseSchema = z.object({
  csrfToken: z.string().min(1),
});

export const registerResponseSchema = z.object({
  status: z.literal('accepted'),
  message: z.string().min(1),
  devVerificationToken: z.string().min(1).optional(),
});

export type RegisterResponse = z.infer<typeof registerResponseSchema>;

export const verificationResponseSchema = z.object({
  status: z.literal('verified'),
});

export const recoveryResponseSchema = z.object({
  status: z.literal('accepted'),
  message: z.string().min(1),
  devResetToken: z.string().min(1).optional(),
});

export type RecoveryResponse = z.infer<typeof recoveryResponseSchema>;

export const recoveryConfirmResponseSchema = z.object({
  status: z.literal('reset'),
});

export type RecoveryConfirmResponse = z.infer<typeof recoveryConfirmResponseSchema>;

export const authResponseSchema = z.object({
  user: publicUserSchema,
  csrfToken: z.string().min(1),
});

export const sessionListSchema = z.object({
  sessions: z.array(authSessionSchema),
});

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
    requestId: z.string().min(1),
  }),
});

export type ApiError = z.infer<typeof apiErrorSchema>;

export const workerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export type WorkerEnv = z.infer<typeof workerEnvSchema>;
