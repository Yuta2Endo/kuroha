import { z } from 'zod';

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('kuroha-api'),
  version: z.string().min(1),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const readinessResponseSchema = z.object({
  status: z.enum(['ok', 'error']),
  checks: z.object({
    database: z.enum(['ok', 'error']),
  }),
  timestamp: z.string().min(1),
});

export type ReadinessResponse = z.infer<typeof readinessResponseSchema>;

const isoDateSchema = z.string().min(1);
export const apiEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    WEB_ORIGIN: z.url().default('http://localhost:3000'),
    AUTH_INTERNAL_URL: z.url().default('http://localhost:3000/api/auth'),
    PASSKEY_RP_ID: z.string().min(1).optional(),
    PASSKEY_ORIGIN: z.url().optional(),
    DATABASE_URL: z.string().min(1),
    MEDIA_STORAGE_DIR: z.string().min(1).default('var/media'),
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    S3_ENDPOINT: z.url().optional(),
    S3_REGION: z.string().min(1).default('auto'),
    S3_BUCKET: z.string().min(1).optional(),
    S3_ACCESS_KEY_ID: z.string().min(1).optional(),
    S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    S3_FORCE_PATH_STYLE: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    METRICS_TOKEN: z.string().min(16).optional(),
    CURSOR_HMAC_SECRET: z.string().min(16).optional(),
    CURSOR_HMAC_SECRET_PREVIOUS: z.string().min(16).optional(),
    TRUSTED_ORIGINS: z.string().optional(),
    REQUIRE_PLATFORM_MFA: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    REQUIRE_WIKI_OWNER_MFA: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    REQUIRE_PLATFORM_STEP_UP: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    REQUIRE_WIKI_STEP_UP: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    AUTH_SESSION_CACHE_TTL_SECONDS: z.coerce.number().int().min(0).max(300).default(30),
    AUTH_SESSION_STALE_GRACE_SECONDS: z.coerce.number().int().min(0).max(900).default(300),
    AUTH_SESSION_CACHE_MAX_ENTRIES: z.coerce.number().int().min(100).max(10_000).default(2000),
    STEP_UP_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(600),
    PLATFORM_SESSION_MAX_AGE_SECONDS: z.coerce
      .number()
      .int()
      .min(300)
      .max(2_592_000)
      .default(43_200),
  })
  .superRefine((env, context) => {
    if (env.NODE_ENV === 'production' && !env.METRICS_TOKEN) {
      context.addIssue({
        code: 'custom',
        path: ['METRICS_TOKEN'],
        message: 'METRICS_TOKEN is required in production.',
      });
    }
    if (env.NODE_ENV === 'production' && !env.CURSOR_HMAC_SECRET) {
      context.addIssue({
        code: 'custom',
        path: ['CURSOR_HMAC_SECRET'],
        message: 'CURSOR_HMAC_SECRET is required in production.',
      });
    }
    if (env.NODE_ENV === 'production' && !env.REQUIRE_PLATFORM_MFA) {
      context.addIssue({
        code: 'custom',
        path: ['REQUIRE_PLATFORM_MFA'],
        message: 'REQUIRE_PLATFORM_MFA must be true in production.',
      });
    }
    if (env.NODE_ENV === 'production' && !env.REQUIRE_WIKI_OWNER_MFA) {
      context.addIssue({
        code: 'custom',
        path: ['REQUIRE_WIKI_OWNER_MFA'],
        message: 'REQUIRE_WIKI_OWNER_MFA must be true in production.',
      });
    }
    if (env.NODE_ENV === 'production' && !env.REQUIRE_PLATFORM_STEP_UP) {
      context.addIssue({
        code: 'custom',
        path: ['REQUIRE_PLATFORM_STEP_UP'],
        message: 'REQUIRE_PLATFORM_STEP_UP must be true in production.',
      });
    }
    if (env.NODE_ENV === 'production' && !env.REQUIRE_WIKI_STEP_UP) {
      context.addIssue({
        code: 'custom',
        path: ['REQUIRE_WIKI_STEP_UP'],
        message: 'REQUIRE_WIKI_STEP_UP must be true in production.',
      });
    }
    if (env.STORAGE_DRIVER === 's3') {
      for (const key of [
        'S3_ENDPOINT',
        'S3_BUCKET',
        'S3_ACCESS_KEY_ID',
        'S3_SECRET_ACCESS_KEY',
      ] as const) {
        if (!env[key]) {
          context.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} is required when STORAGE_DRIVER=s3.`,
          });
        }
      }
    }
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

export const SECURITY_EVENT_CATEGORIES = [
  'all',
  'sign-in',
  'session',
  'password',
  'email',
  'mfa',
  'passkey',
  'step-up',
] as const;

export const securityEventCategorySchema = z.enum(SECURITY_EVENT_CATEGORIES);

export type SecurityEventCategory = z.infer<typeof securityEventCategorySchema>;

export const securityEventSchema = z.object({
  id: z.uuid(),
  action: z.string().min(1),
  metadataRedacted: z.record(z.string(), z.unknown()),
  createdAt: isoDateSchema,
});

export type SecurityEvent = z.infer<typeof securityEventSchema>;

export const securityEventListSchema = z.object({
  events: z.array(securityEventSchema),
  nextCursor: z.string().nullable(),
  total: z.number().int().nonnegative(),
});

export type SecurityEventList = z.infer<typeof securityEventListSchema>;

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
  crimson: { light: '#B51F35', dark: '#E05A6E' },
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

export const PAGE_STATUSES = [
  'draft',
  'review_pending',
  'changes_requested',
  'published',
  'archived',
] as const;

export type PageStatus = (typeof PAGE_STATUSES)[number];

export const pageHeadingSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  level: z.number().int().min(1).max(6),
});

export type PageHeading = z.infer<typeof pageHeadingSchema>;

export const wikiCategorySchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
});

export type WikiCategory = z.infer<typeof wikiCategorySchema>;

export const wikiTagSchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
});

export type WikiTag = z.infer<typeof wikiTagSchema>;

export const pageSummarySchema = z.object({
  id: z.uuid(),
  wikiId: z.uuid(),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  status: z.enum(PAGE_STATUSES),
  language: z.string().min(2),
  revisionNumber: z.number().int().positive(),
  currentRevisionId: z.uuid(),
  publishedRevisionId: z.uuid().nullable(),
  publishedAt: isoDateSchema.nullable(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
  categories: z.array(wikiCategorySchema),
  tags: z.array(wikiTagSchema),
});

export type PageSummary = z.infer<typeof pageSummarySchema>;

export const pageRevisionSummarySchema = z.object({
  id: z.uuid(),
  pageId: z.uuid(),
  revisionNumber: z.number().int().positive(),
  summary: z.string(),
  authorId: z.uuid(),
  authorName: z.string().min(1),
  createdAt: isoDateSchema,
  contentHash: z.string().min(1),
});

export type PageRevisionSummary = z.infer<typeof pageRevisionSummarySchema>;

export const pageRevisionDetailSchema = pageRevisionSummarySchema.extend({
  parentRevisionId: z.uuid().nullable(),
  contentSource: z.string(),
  contentHtml: z.string(),
  headings: z.array(pageHeadingSchema),
  rendererVersion: z.string().min(1),
});

export type PageRevisionDetail = z.infer<typeof pageRevisionDetailSchema>;

export const pageDetailSchema = pageSummarySchema.extend({
  currentRevision: pageRevisionDetailSchema,
  publishedRevision: pageRevisionDetailSchema.nullable(),
});

export type PageDetail = z.infer<typeof pageDetailSchema>;

export const publicPageSchema = z.object({
  id: z.uuid(),
  wikiSlug: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  language: z.string().min(2),
  revisionNumber: z.number().int().positive(),
  publishedAt: isoDateSchema,
  updatedAt: isoDateSchema,
  contentHtml: z.string(),
  headings: z.array(pageHeadingSchema),
  categories: z.array(wikiCategorySchema),
  tags: z.array(wikiTagSchema),
  authorName: z.string().min(1),
});

export type PublicPage = z.infer<typeof publicPageSchema>;

export const publicPageSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  publishedAt: isoDateSchema,
  updatedAt: isoDateSchema,
});

export type PublicPageSummary = z.infer<typeof publicPageSummarySchema>;

export const pageDiffLineSchema = z.object({
  type: z.enum(['same', 'added', 'removed']),
  text: z.string(),
});

export type PageDiffLine = z.infer<typeof pageDiffLineSchema>;

export const pageDiffSchema = z.object({
  fromRevision: z.number().int().positive(),
  toRevision: z.number().int().positive(),
  lines: z.array(pageDiffLineSchema),
});

export type PageDiff = z.infer<typeof pageDiffSchema>;

export const wikiArchiveRevisionSchema = z.object({
  number: z.number().int().positive(),
  summary: z.string(),
  contentSource: z.string(),
  contentHtml: z.string(),
  contentHash: z.string().min(1),
  rendererVersion: z.string().min(1),
  authorName: z.string().min(1),
  createdAt: isoDateSchema,
});

export type WikiArchiveRevision = z.infer<typeof wikiArchiveRevisionSchema>;

export const wikiArchivePageSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  status: z.enum(PAGE_STATUSES),
  language: z.string().min(2),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
  publishedAt: isoDateSchema.nullable(),
  categories: z.array(z.string().min(1)),
  tags: z.array(z.string().min(1)),
  currentRevision: wikiArchiveRevisionSchema,
  publishedRevision: wikiArchiveRevisionSchema.nullable(),
});

export type WikiArchivePage = z.infer<typeof wikiArchivePageSchema>;

export const wikiArchiveSchema = z.object({
  format: z.literal('kuroha.wiki-archive'),
  formatVersion: z.literal(1),
  exportedAt: isoDateSchema,
  pageCount: z.number().int().min(0),
  wiki: z.object({
    slug: z.string().min(1),
    name: z.string().min(1),
    description: z.string(),
    visibility: z.enum(['public', 'unlisted', 'private']),
    status: z.enum(['draft', 'active', 'suspended', 'archived', 'deletion_pending', 'deleted']),
    defaultLocale: z.string().min(2),
    createdAt: isoDateSchema,
    updatedAt: isoDateSchema,
  }),
  categories: z.array(z.object({ slug: z.string().min(1), name: z.string().min(1) })),
  tags: z.array(z.object({ slug: z.string().min(1), name: z.string().min(1) })),
  pages: z.array(wikiArchivePageSchema),
});

export type WikiArchive = z.infer<typeof wikiArchiveSchema>;

export const mediaIntentInputSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  byteSize: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024),
});

export type MediaIntentInput = z.infer<typeof mediaIntentInputSchema>;

export const mediaUploadIntentSchema = z.object({
  id: z.uuid(),
  uploadPath: z.string().min(1),
  expiresAt: isoDateSchema,
});

export type MediaUploadIntent = z.infer<typeof mediaUploadIntentSchema>;

export const mediaAssetSchema = z.object({
  id: z.uuid(),
  wikiId: z.uuid(),
  filename: z.string().min(1),
  contentType: z.string().min(1),
  byteSize: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  url: z.string().min(1),
  thumbnailUrl: z.string().min(1).nullable(),
  createdAt: isoDateSchema,
});

export type MediaAsset = z.infer<typeof mediaAssetSchema>;

export const searchArticleSchema = z.object({
  wikiSlug: z.string().min(1),
  wikiName: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  snippet: z.string(),
  publishedAt: isoDateSchema,
  updatedAt: isoDateSchema,
  canonicalPath: z.string().min(1),
});

export type SearchArticle = z.infer<typeof searchArticleSchema>;

export const searchWikiSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  updatedAt: isoDateSchema,
});

export type SearchWiki = z.infer<typeof searchWikiSchema>;

export const searchResponseSchema = z.object({
  query: z.string(),
  articles: z.array(searchArticleSchema),
  wikis: z.array(searchWikiSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().positive().optional(),
  hasMore: z.boolean().optional(),
});

export type SearchResponse = z.infer<typeof searchResponseSchema>;

export const COMMUNITY_REASON_CODES = [
  'spam',
  'abuse',
  'harassment',
  'misinformation',
  'off_topic',
  'other',
] as const;
export type CommunityReasonCode = (typeof COMMUNITY_REASON_CODES)[number];

export const MODERATION_ACTION_TYPES = [
  'hide_thread',
  'restore_thread',
  'lock_thread',
  'unlock_thread',
  'hide_post',
  'restore_post',
  'resolve_report',
  'dismiss_report',
  'escalate_report',
] as const;
export type ModerationActionType = (typeof MODERATION_ACTION_TYPES)[number];

export const communitySettingsSchema = z.object({
  discussionsEnabled: z.boolean(),
  reportsEnabled: z.boolean(),
});
export type CommunitySettings = z.infer<typeof communitySettingsSchema>;

export const communitySettingsUpdateSchema = z.object({
  discussionsEnabled: z.boolean().optional(),
  reportsEnabled: z.boolean().optional(),
});
export type CommunitySettingsUpdate = z.infer<typeof communitySettingsUpdateSchema>;

export const discussionPostSchema = z.object({
  id: z.uuid(),
  authorName: z.string().min(1),
  bodyHtml: z.string(),
  status: z.enum(['visible', 'hidden', 'deleted']),
  createdAt: isoDateSchema,
});
export type DiscussionPost = z.infer<typeof discussionPostSchema>;

export const discussionThreadSchema = z.object({
  id: z.uuid(),
  pageId: z.uuid().nullable(),
  title: z.string().min(1),
  bodyHtml: z.string(),
  authorName: z.string().min(1),
  status: z.enum(['visible', 'hidden', 'locked', 'deleted']),
  pinned: z.boolean(),
  postCount: z.number().int().nonnegative(),
  createdAt: isoDateSchema,
  lastActivityAt: isoDateSchema,
  posts: z.array(discussionPostSchema),
});
export type DiscussionThread = z.infer<typeof discussionThreadSchema>;

export const discussionForumSchema = z.object({
  settings: communitySettingsSchema,
  threads: z.array(discussionThreadSchema),
});
export type DiscussionForum = z.infer<typeof discussionForumSchema>;

export const moderationReportSchema = z.object({
  id: z.uuid(),
  targetType: z.enum(['thread', 'post', 'page']),
  targetId: z.uuid(),
  targetPreview: z.string(),
  reporterName: z.string().min(1),
  reasonCode: z.enum(COMMUNITY_REASON_CODES),
  reasonText: z.string(),
  status: z.enum(['open', 'escalated', 'resolved', 'dismissed']),
  createdAt: isoDateSchema,
  resolvedAt: isoDateSchema.nullable(),
});
export type ModerationReport = z.infer<typeof moderationReportSchema>;

export const moderationQueueSchema = z.object({
  reports: z.array(moderationReportSchema),
  openCount: z.number().int().nonnegative(),
  escalatedCount: z.number().int().nonnegative(),
});
export type ModerationQueue = z.infer<typeof moderationQueueSchema>;

export const notificationSchema = z.object({
  id: z.uuid(),
  type: z.enum([
    'discussion.reply',
    'moderation.action',
    'report.created',
    'platform.break_glass',
    'platform.support_access',
  ]),
  wikiSlug: z.string().nullable(),
  title: z.string().min(1),
  message: z.string(),
  href: z.string().nullable(),
  readAt: isoDateSchema.nullable(),
  createdAt: isoDateSchema,
});
export type CommunityNotification = z.infer<typeof notificationSchema>;

export const notificationListSchema = z.object({
  notifications: z.array(notificationSchema),
  unread: z.number().int().nonnegative(),
});
export type NotificationList = z.infer<typeof notificationListSchema>;

export const notificationPreferencesSchema = z.object({
  inAppEnabled: z.boolean(),
});
export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>;

export const PLATFORM_ROLES = ['platform_admin', 'support', 'auditor'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const PLATFORM_PERMISSIONS = [
  'platform:tenants_read',
  'platform:tenants_manage',
  'platform:support_access',
  'platform:audit_read',
  'platform:flags_manage',
  'platform:staff_manage',
  'platform:access_review',
  'platform:feedback_manage',
] as const;
export type PlatformPermission = (typeof PLATFORM_PERMISSIONS)[number];

export const WIKI_PERMISSIONS = [
  'wiki:read',
  'wiki:update',
  'wiki:manage_members',
  'wiki:manage_domains',
  'wiki:manage_lifecycle',
  'wiki:audit_read',
  'wiki:export',
  'page:read',
  'page:create',
  'page:update',
  'page:submit',
  'page:review',
  'page:publish',
  'page:archive',
  'media:read',
  'media:upload',
  'media:manage',
  'search:reindex',
  'community:read',
  'community:post',
  'community:moderate',
  'community:settings',
] as const;
export type WikiPermission = (typeof WIKI_PERMISSIONS)[number];

export const STEP_UP_SCOPES = [...PLATFORM_PERMISSIONS, ...WIKI_PERMISSIONS] as const;
export type StepUpScope = (typeof STEP_UP_SCOPES)[number];

export const STEP_UP_SCOPE_LABELS: Record<StepUpScope, string> = {
  'platform:tenants_read': 'view tenant details',
  'platform:tenants_manage': 'manage tenant lifecycle',
  'platform:support_access': 'manage support access',
  'platform:audit_read': 'review platform audit logs',
  'platform:flags_manage': 'manage feature flags',
  'platform:staff_manage': 'manage platform staff',
  'platform:access_review': 'review platform access',
  'platform:feedback_manage': 'triage beta feedback',
  'wiki:read': 'view this Wiki',
  'wiki:update': 'change Wiki settings',
  'wiki:manage_members': 'manage Wiki members',
  'wiki:manage_domains': 'manage Wiki domains',
  'wiki:manage_lifecycle': 'change the Wiki lifecycle',
  'wiki:audit_read': 'review Wiki audit logs',
  'wiki:export': 'export the Wiki archive',
  'page:read': 'view pages',
  'page:create': 'create pages',
  'page:update': 'edit pages',
  'page:submit': 'submit pages for review',
  'page:review': 'review a page',
  'page:publish': 'publish a page',
  'page:archive': 'archive a page',
  'media:read': 'view Wiki media',
  'media:upload': 'upload Wiki media',
  'media:manage': 'manage Wiki media',
  'search:reindex': 'rebuild the Wiki search index',
  'community:read': 'view community content',
  'community:post': 'post community content',
  'community:moderate': 'moderate community content',
  'community:settings': 'change community settings',
};

const STEP_UP_SCOPE_SET: ReadonlySet<string> = new Set(STEP_UP_SCOPES);

export function isStepUpScope(value: string): value is StepUpScope {
  return STEP_UP_SCOPE_SET.has(value);
}

export function stepUpScopeLabel(scope: string): string {
  return (STEP_UP_SCOPE_LABELS as Record<string, string>)[scope] ?? 'perform this sensitive action';
}

export const SUPPORT_ACCESS_KINDS = ['standard', 'break_glass'] as const;
export type SupportAccessKind = (typeof SUPPORT_ACCESS_KINDS)[number];

export const SUPPORT_ACCESS_REASON_CODES = [
  'incident',
  'security',
  'data_request',
  'migration',
  'billing',
  'other',
] as const;
export type SupportAccessReasonCode = (typeof SUPPORT_ACCESS_REASON_CODES)[number];

export const TENANT_LIFECYCLE_ACTIONS = ['activate', 'suspend', 'archive'] as const;
export type TenantLifecycleAction = (typeof TENANT_LIFECYCLE_ACTIONS)[number];

export const TENANT_LIFECYCLE_REASONS = [
  'abuse',
  'security',
  'billing',
  'request',
  'policy',
  'other',
] as const;
export type TenantLifecycleReason = (typeof TENANT_LIFECYCLE_REASONS)[number];

export const platformAccessSchema = z.object({
  userId: z.uuid(),
  role: z.enum(PLATFORM_ROLES),
  permissions: z.array(z.enum(PLATFORM_PERMISSIONS)),
});
export type PlatformAccess = z.infer<typeof platformAccessSchema>;

export const platformSessionSchema = z.object({
  access: platformAccessSchema.nullable(),
});
export type PlatformSession = z.infer<typeof platformSessionSchema>;

export const platformStaffSchema = z.object({
  userId: z.uuid(),
  email: z.email(),
  displayName: z.string().min(1),
  role: z.enum(PLATFORM_ROLES),
  status: z.enum(['active', 'suspended', 'revoked']),
  grantedAt: isoDateSchema,
  revokedAt: isoDateSchema.nullable(),
  lastAuditAt: isoDateSchema.nullable(),
});
export type PlatformStaff = z.infer<typeof platformStaffSchema>;

export const platformTenantSchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  visibility: z.enum(['public', 'unlisted', 'private']),
  status: z.enum(['draft', 'active', 'suspended', 'archived', 'deletion_pending', 'deleted']),
  ownerUserId: z.uuid(),
  ownerEmail: z.email(),
  ownerName: z.string().min(1),
  defaultLocale: z.string().min(2),
  memberCount: z.number().int().nonnegative(),
  pageCount: z.number().int().nonnegative(),
  openReportCount: z.number().int().nonnegative(),
  lastAuditAt: isoDateSchema.nullable(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
});
export type PlatformTenant = z.infer<typeof platformTenantSchema>;

export const platformAuditEventSchema = z.object({
  id: z.uuid(),
  sequence: z.number().int().nonnegative().nullable(),
  actorUserId: z.uuid().nullable(),
  actorEmail: z.email().nullable(),
  actorName: z.string().nullable(),
  wikiId: z.uuid().nullable(),
  wikiSlug: z.string().nullable(),
  action: z.string().min(1),
  targetType: z.string().min(1),
  targetId: z.string().nullable(),
  reason: z.string().nullable(),
  metadataRedacted: z.record(z.string(), z.unknown()),
  prevHash: z.string().nullable(),
  eventHash: z.string().nullable(),
  createdAt: isoDateSchema,
});
export type PlatformAuditEvent = z.infer<typeof platformAuditEventSchema>;

export const platformAuditListSchema = z.object({
  events: z.array(platformAuditEventSchema),
  nextCursor: z.string().nullable(),
  total: z.number().int().nonnegative(),
});
export type PlatformAuditList = z.infer<typeof platformAuditListSchema>;

export const platformAuditActionSchema = z.object({
  action: z.string().min(1),
  count: z.number().int().nonnegative(),
});
export type PlatformAuditAction = z.infer<typeof platformAuditActionSchema>;

export const platformAuditActionsSchema = z.object({
  actions: z.array(platformAuditActionSchema),
});
export type PlatformAuditActions = z.infer<typeof platformAuditActionsSchema>;

export const platformAuditVerificationSchema = z.object({
  valid: z.boolean(),
  events: z.number().int().nonnegative(),
  brokenAtSequence: z.number().int().nonnegative().nullable(),
  lastHash: z.string(),
  verifiedAt: isoDateSchema,
});
export type PlatformAuditVerification = z.infer<typeof platformAuditVerificationSchema>;

export const platformTenantDomainSchema = z.object({
  id: z.uuid(),
  hostname: z.string().min(1),
  verificationStatus: z.enum(['pending', 'verified', 'failed']),
  tlsStatus: z.enum(['pending', 'active', 'failed']),
  isPrimary: z.boolean(),
});
export type PlatformTenantDomain = z.infer<typeof platformTenantDomainSchema>;

export const supportAccessGrantSchema = z.object({
  id: z.uuid(),
  wikiId: z.uuid(),
  wikiSlug: z.string().min(1),
  wikiName: z.string().min(1),
  grantedToUserId: z.uuid(),
  grantedToEmail: z.email(),
  grantedToName: z.string().min(1),
  grantedByUserId: z.uuid(),
  grantedByEmail: z.email(),
  kind: z.enum(SUPPORT_ACCESS_KINDS),
  reasonCode: z.enum(SUPPORT_ACCESS_REASON_CODES),
  reasonText: z.string(),
  expiresAt: isoDateSchema,
  revokedAt: isoDateSchema.nullable(),
  active: z.boolean(),
  createdAt: isoDateSchema,
});
export type SupportAccessGrant = z.infer<typeof supportAccessGrantSchema>;

export const supportAccessListSchema = z.object({
  grants: z.array(supportAccessGrantSchema),
});
export type SupportAccessList = z.infer<typeof supportAccessListSchema>;

export const supportViewMemberSchema = z.object({
  userId: z.uuid(),
  email: z.email(),
  displayName: z.string().min(1),
  status: z.enum(['invited', 'active', 'suspended']),
  roles: z.array(z.enum(['owner', 'admin', 'editor', 'moderator', 'member'])),
});
export type SupportViewMember = z.infer<typeof supportViewMemberSchema>;

export const supportViewPageSchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  title: z.string().min(1),
  status: z.string().min(1),
  updatedAt: isoDateSchema,
});
export type SupportViewPage = z.infer<typeof supportViewPageSchema>;

export const supportViewSchema = z.object({
  tenant: platformTenantSchema,
  grant: supportAccessGrantSchema,
  members: z.array(supportViewMemberSchema),
  pages: z.array(supportViewPageSchema),
  domains: z.array(platformTenantDomainSchema),
  communitySettings: z.object({
    discussionsEnabled: z.boolean(),
    reportsEnabled: z.boolean(),
  }),
  recentAudit: z.array(platformAuditEventSchema),
});
export type SupportView = z.infer<typeof supportViewSchema>;

export const platformTenantDetailSchema = z.object({
  tenant: platformTenantSchema,
  domains: z.array(platformTenantDomainSchema),
  supportGrants: z.array(supportAccessGrantSchema),
  recentAudit: z.array(platformAuditEventSchema),
  flagOverrides: z.array(
    z.object({
      key: z.string().min(1),
      enabled: z.boolean(),
      updatedAt: isoDateSchema,
    }),
  ),
});
export type PlatformTenantDetail = z.infer<typeof platformTenantDetailSchema>;

export const accessReviewFindingSchema = z.object({
  code: z.string().min(1),
  severity: z.enum(['info', 'warning', 'critical']),
  message: z.string().min(1),
  wikiSlug: z.string().nullable(),
  userEmail: z.string().nullable(),
});
export type AccessReviewFinding = z.infer<typeof accessReviewFindingSchema>;

export const platformAccessReviewSchema = z.object({
  id: z.uuid(),
  reviewerUserId: z.uuid(),
  reviewerName: z.string().min(1),
  notes: z.string(),
  findings: z.array(accessReviewFindingSchema),
  createdAt: isoDateSchema,
});
export type PlatformAccessReview = z.infer<typeof platformAccessReviewSchema>;

export const platformReviewSchema = z.object({
  staff: z.array(platformStaffSchema),
  tenants: z.array(platformTenantSchema),
  activeGrants: z.array(supportAccessGrantSchema),
  recentReviews: z.array(platformAccessReviewSchema),
  findings: z.array(accessReviewFindingSchema),
  auditVerification: platformAuditVerificationSchema,
  generatedAt: isoDateSchema,
});
export type PlatformReview = z.infer<typeof platformReviewSchema>;

export const platformOverviewSchema = z.object({
  tenants: z.object({
    total: z.number().int().nonnegative(),
    active: z.number().int().nonnegative(),
    suspended: z.number().int().nonnegative(),
    archived: z.number().int().nonnegative(),
    draft: z.number().int().nonnegative(),
  }),
  staffCount: z.number().int().nonnegative(),
  activeSupportGrants: z.number().int().nonnegative(),
  lastReviewAt: isoDateSchema.nullable(),
  auditVerification: platformAuditVerificationSchema,
  generatedAt: isoDateSchema,
});
export type PlatformOverview = z.infer<typeof platformOverviewSchema>;

export const featureFlagOverrideSchema = z.object({
  wikiId: z.uuid(),
  wikiSlug: z.string().min(1),
  wikiName: z.string().min(1),
  enabled: z.boolean(),
  updatedAt: isoDateSchema,
});
export type FeatureFlagOverride = z.infer<typeof featureFlagOverrideSchema>;

export const featureFlagSchema = z.object({
  key: z.string().min(2),
  name: z.string().min(1),
  description: z.string(),
  enabled: z.boolean(),
  rolloutPercentage: z.number().int().min(0).max(100),
  isPublic: z.boolean(),
  overrides: z.array(featureFlagOverrideSchema),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
});
export type FeatureFlag = z.infer<typeof featureFlagSchema>;

export const featureFlagListSchema = z.object({
  flags: z.array(featureFlagSchema),
});
export type FeatureFlagList = z.infer<typeof featureFlagListSchema>;

export const publicFeaturesSchema = z.object({
  features: z.record(z.string(), z.boolean()),
});
export type PublicFeatures = z.infer<typeof publicFeaturesSchema>;

export const FEEDBACK_CATEGORIES = [
  'bug',
  'usability',
  'accessibility',
  'performance',
  'content',
  'other',
] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_STATUSES = ['open', 'triaged', 'resolved', 'dismissed'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const betaFeedbackSchema = z.object({
  id: z.uuid(),
  category: z.enum(FEEDBACK_CATEGORIES),
  message: z.string().min(10).max(4000),
  pagePath: z.string().nullable(),
  status: z.enum(FEEDBACK_STATUSES),
  triageNotes: z.string().nullable(),
  reporterUserId: z.uuid(),
  reporterEmail: z.email(),
  reporterName: z.string().min(1),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
  triagedAt: isoDateSchema.nullable(),
});
export type BetaFeedback = z.infer<typeof betaFeedbackSchema>;

export const betaFeedbackListSchema = z.object({
  items: z.array(betaFeedbackSchema),
  counts: z.object({
    open: z.number().int().nonnegative(),
    triaged: z.number().int().nonnegative(),
    resolved: z.number().int().nonnegative(),
    dismissed: z.number().int().nonnegative(),
  }),
});
export type BetaFeedbackList = z.infer<typeof betaFeedbackListSchema>;

export const workerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export type WorkerEnv = z.infer<typeof workerEnvSchema>;
