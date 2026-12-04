# Stage 08 Report: Community and Moderation

- Date: 2026-12-04
- Branch: `stage-08-community`
- Scope: discussions, reports, moderation queues, notifications, per-Wiki
  community policy, audit records, and abuse limits
- Gate: abuse and moderation scenarios pass

## 1. Scope and non-goals

Completed:

- Page-scoped discussion threads and replies with public read access.
- Wiki-level discussion and reporting switches.
- Controlled Markdown rendering and sanitization for all community bodies.
- Reason-coded content reports with duplicate-open protection.
- Moderator queues and hide, restore, lock, unlock, resolve, dismiss, and
  escalate actions.
- Append-only moderation audit records and affected-author notifications.
- In-app notifications with recipient scoping and a user preference.
- Fixed-window rate limits for thread, post, and report creation.
- Talk pages, moderation UI, notification centre, and Wiki community settings.

Not in scope:

- Email or push notifications.
- Appeals, moderator assignment, SLAs, or bulk moderation.
- Thread/post editing or deletion.
- Page hiding from a page report.
- Automated abuse detection or CAPTCHA.
- Production deployment, DNS, or data migration.

## 2. Database

Migration `apps/api/db/migrations/008_community.sql` adds:

- `wiki_community_settings` - per-Wiki `discussions_enabled` and
  `reports_enabled`, default true.
- `discussion_threads` - Wiki, optional published page, author, title, sanitized
  body, status (`visible`, `hidden`, `locked`, `deleted`), pinned flag, and
  activity timestamps. Composite `(id, wiki_id)` uniqueness supports tenant-safe
  post references.
- `discussion_posts` - Wiki, thread, author, sanitized body, status, timestamps.
- `content_reports` - target type/id, reason code, optional text, status
  (`open`, `escalated`, `resolved`, `dismissed`), resolver, timestamps. A partial
  unique index blocks duplicate open reports from one reporter for one target.
- `moderation_actions` - actor, report, target, action, reason code/text.
- `notifications` - recipient, optional Wiki, type, bounded JSON payload,
  read timestamp.

Migration `apps/api/db/migrations/009_notification_preferences.sql` adds
`notification_preferences` with an in-app toggle defaulting to enabled.

Both migrations were applied to the development and test databases.

## 3. API

### Discussions

| Method | Route | Access |
|---|---|---|
| `GET` | `/api/v1/public/wikis/{slug}/discussions?pageSlug=...` | Anonymous, public/unlisted active Wiki |
| `POST` | `/api/v1/wikis/{wikiId}/discussions` | Session + `community:post` |
| `POST` | `/api/v1/wikis/{wikiId}/discussions/{threadId}/posts` | Session + `community:post` |
| `GET` | `/api/v1/wikis/{wikiId}/community/settings` | Session + `community:settings` |
| `PATCH` | `/api/v1/wikis/{wikiId}/community/settings` | Session + `community:settings` |

### Reports and moderation

| Method | Route | Access |
|---|---|---|
| `POST` | `/api/v1/reports` | Session, accessible Wiki, not own content |
| `GET` | `/api/v1/wikis/{wikiId}/moderation/reports?status=...` | Session + `community:moderate` |
| `POST` | `/api/v1/wikis/{wikiId}/moderation/reports/{reportId}/actions` | Session + `community:moderate` |

### Notifications

| Method | Route | Access |
|---|---|---|
| `GET` | `/api/v1/notifications` | Session, own notifications |
| `GET/PATCH` | `/api/v1/notifications/preferences` | Session, own preference |
| `POST` | `/api/v1/notifications/{id}/read` | Session, own notification |
| `POST` | `/api/v1/notifications/read-all` | Session, own notifications |

All community mutation routes use explicit per-body validation because the API
runs under `tsx` without decorator metadata. Private and non-tenant responses do
not disclose resource existence.

## 4. Discussion and notification behavior

- Threads and posts are rendered with the Stage 06 Markdown sanitizer. Raw HTML
  is escaped and unsafe schemes/scripts are removed.
- Public reads require an active public or unlisted Wiki. Page-scoped reads also
  require a currently published page.
- Hidden threads/posts are excluded from public reads. Locked threads remain
  visible but reject new replies.
- Reply notifications go to the thread author unless they replied to themselves.
- Notifications honor `in_app_enabled`; with the toggle off, no new in-app rows
  are created for that user.
- Notification list, read, and read-all operations are scoped to the recipient;
  another user receives 404.
- Thread creation is limited to 5/hour, post creation to 30/10 minutes, and
  reports to 20/hour per user.

## 5. Moderation behavior

- Reports store a controlled reason code and optional note.
- The queue supports `open`, `escalated`, `resolved`, `dismissed`, and all
  filters, with open/escalated counts.
- Thread actions: hide, restore, lock, unlock.
- Post actions: hide, restore.
- Report actions: resolve, dismiss, escalate.
- Every action stores actor, target, action, reason, and report reference, and
  writes `moderation.action` to the append-only audit table.
- Content actions notify the affected author. Notifications link back to the
  discussion or the moderation page without exposing private details.
- A page report can be resolved, dismissed, or escalated; it does not change the
  page lifecycle.

## 6. Web UI

- `/w/[slug]/talk/[pageSlug]` - public talk page with thread list, sanitized
  bodies, replies, report forms, lock state, and member-only posting.
- Article pages link to the talk page with `Discuss this article`.
- `/w/[slug]/moderation` - report queue with filters, reason-coded action form,
  and audit-backed updates.
- `/account/notifications` - notification list, mark-one/read-all, and in-app
  preference toggle.
- Wiki settings - community discussion and report toggles for owner/admin, plus
  a link to moderation.
- Account panel links to notifications.
- All new surfaces have loading, empty, unavailable, and validation states and
  use existing accessible primitives.

## 7. Tests

New API suite `apps/api/test/community.e2e-spec.ts` covers:

- thread creation, reply, public read, sanitized script content, and lock state;
- report creation, duplicate-open rejection, self-report rejection, queue access,
  hide, restore, lock, resolve, and notifications;
- notification ownership, read/read-all, and preference suppression;
- discussion/report switches, non-owner settings denial, private-Wiki report
  boundary, and cross-tenant moderation 404;
- per-user thread rate limit returning 429.

New Playwright coverage creates a thread, posts a reply, verifies escaped script
text, loads the moderation queue, loads notifications, and runs axe checks on
talk, moderation, and notification pages on desktop and mobile.

## 8. Verification

| Command | Result |
|---|---|
| `pnpm format:check` | clean |
| `pnpm lint` | clean (Next Pages-directory warning only) |
| `pnpm typecheck` | all 7 workspace projects pass |
| `pnpm test` | 5 files / 16 tests pass |
| `pnpm test:api` | 5 suites / 23 tests pass |
| `pnpm build` | Next.js 36 routes; API and worker compile |
| `pnpm test:e2e` | 31 passed, 1 intentionally skipped |

## 9. Limitations and follow-ups

- No email, push, or digest notifications.
- No appeals, moderator assignment, report SLAs, bulk moderation, or pagination.
- No thread/post editing or deletion; hiding is reversible but not retention.
- Page reports cannot hide a page.
- Rate limits are fixed-window and in-memory-of-database; no anomaly detection or
  CAPTCHA.
- No PostgreSQL RLS; tenant isolation remains application-enforced.
- No production deployment, DNS, TLS automation, or production migration.

## 10. Gate checklist

- [x] Public discussion reads enforce Wiki status, visibility, and page
      publication.
- [x] Only active Wiki members can create threads and replies.
- [x] Community Markdown is sanitized and XSS attempts are escaped.
- [x] Reports are reason-coded, tenant-scoped, non-self, and deduplicated.
- [x] Moderators can hide, restore, lock, resolve, dismiss, and escalate.
- [x] Every moderation action is audited and reason-coded.
- [x] Hidden content disappears from public reads and locked threads reject
      replies.
- [x] Notifications are recipient-scoped and respect the in-app preference.
- [x] Cross-tenant and permission-negative tests pass.
- [x] No deployment, DNS change, production migration, or push was performed.

## 11. Next step

Stage 09 platform administration has not started. Await owner review of the
Stage 08 gate and approval before proceeding.
