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

export const WIKI_THEME_ACCENT_KEYS = ['crimson', 'indigo', 'teal', 'amber'] as const;
export type WikiThemeAccent = (typeof WIKI_THEME_ACCENT_KEYS)[number];

export const WIKI_THEME_ACCENTS: Record<WikiThemeAccent, { light: string; dark: string }> = {
  crimson: { light: '#B51F35', dark: '#D83A50' },
  indigo: { light: '#4338CA', dark: '#818CF8' },
  teal: { light: '#0F766E', dark: '#5EEAD4' },
  amber: { light: '#92400E', dark: '#FBBF24' },
};

export const WIKI_THEME_DEFAULTS = {
  accent: 'crimson',
  colorMode: 'dark',
  typography: 'editorial',
  layout: 'standard',
} as const;

export const wikiThemeSchema = z
  .object({
    accent: z.enum(WIKI_THEME_ACCENT_KEYS),
    colorMode: z.enum(['dark', 'light', 'system']),
    typography: z.enum(['editorial', 'compact']),
    layout: z.enum(['standard', 'wide']),
  })
  .strict();

export type WikiTheme = z.infer<typeof wikiThemeSchema>;

export const wikiThemeUpdateSchema = wikiThemeSchema.partial();

export type WikiThemeUpdate = z.infer<typeof wikiThemeUpdateSchema>;

export const wikiThemeResponseSchema = z.object({
  wikiId: z.uuid(),
  theme: wikiThemeSchema,
  updatedAt: isoDateSchema.nullable(),
});

export type WikiThemeResponse = z.infer<typeof wikiThemeResponseSchema>;

export const publicWikiSchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  visibility: z.enum(['public', 'unlisted', 'private']),
  status: z.enum(['draft', 'active', 'suspended', 'archived', 'deletion_pending', 'deleted']),
  defaultLocale: z.string().min(2),
  theme: wikiThemeSchema,
});

export type PublicWiki = z.infer<typeof publicWikiSchema>;

export const workerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export type WorkerEnv = z.infer<typeof workerEnvSchema>;
