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
  MEDIA_STORAGE_DIR: z.string().min(1).default('var/media'),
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
  type: z.enum(['discussion.reply', 'moderation.action', 'report.created']),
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

export const workerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export type WorkerEnv = z.infer<typeof workerEnvSchema>;
