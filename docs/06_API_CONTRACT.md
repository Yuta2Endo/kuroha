# 06 — API Contract

> **Implementation note (Stage 04):** Tenant and Wiki endpoints are implemented
> under `/api/v1/wikis`, `/api/v1/wikis/{wikiId}/members`,
> `/api/v1/wikis/{wikiId}/domains`, and `/api/v1/tenant/context`. All require a
> Better Auth session; permissions are enforced server-side from the authenticated
> user and Wiki membership. See `docs/reports/STAGE_04_REPORT.md`.
>
> **Stage 05 additions:** `GET`/`PATCH /api/v1/wikis/{wikiId}/theme` manage the
> constrained Wiki theme, and `GET /api/v1/public/wikis/{slug}` exposes active
> non-private Wiki identity without authentication. See
> `docs/reports/STAGE_05_REPORT.md`.

## 1. Conventions

- Base path: `/api/v1`.
- JSON request/response bodies.
- OpenAPI is the source of truth for generated clients and API docs.
- Use consistent error envelopes and HTTP semantics.
- Every response includes or propagates a correlation ID.
- Authenticated responses containing personal or private tenant data use `Cache-Control: private, no-store`.
- Pagination uses cursor pagination for feeds and large collections.
- Mutating operations support idempotency where retries are possible.
- Never expose internal stack traces, SQL, tokens, or secrets.

## 2. Example error envelope

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action.",
    "requestId": "opaque-correlation-id"
  }
}
```

## 3. Endpoint groups

### Identity
- `POST /auth/register`
- `POST /auth/login` or OIDC callback flow
- `POST /auth/logout`
- `POST /auth/recovery`
- `GET /users/me`
- `PATCH /users/me`
- `GET /users/me/sessions`
- `DELETE /users/me/sessions/{sessionId}`

> **Stage 03 implementation:** Better Auth serves these operations at
> `/api/auth/*` (sign-up, sign-in, sign-out, verification, recovery, session
> list/revocation, profile update). The NestJS product API exposes
> `GET /api/v1/users/me`; it delegates session validation to Better Auth rather
> than duplicating the endpoints.

### Portal
- `GET /portal/overview`
- `GET /portal/wikis`
- `GET /portal/categories`
- `GET /portal/trending`
- `GET /portal/recent`
- `GET /search`

### Wiki
- `POST /wikis`
- `GET /wikis/{wikiId}`
- `PATCH /wikis/{wikiId}`
- `POST /wikis/{wikiId}/members/invitations`
- `GET /wikis/{wikiId}/members`
- `PATCH /wikis/{wikiId}/members/{userId}`
- `POST /wikis/{wikiId}/domains`
- `POST /wikis/{wikiId}/domains/{domainId}/verify`
- `GET /wikis/{wikiId}/export`

### Content
- `GET /wikis/{wikiId}/pages`
- `POST /wikis/{wikiId}/pages`
- `GET /wikis/{wikiId}/pages/{pageId}`
- `PATCH /wikis/{wikiId}/pages/{pageId}`
- `POST /wikis/{wikiId}/pages/{pageId}/publish`
- `GET /wikis/{wikiId}/pages/{pageId}/revisions`
- `GET /wikis/{wikiId}/pages/{pageId}/revisions/{revisionId}`
- `POST /wikis/{wikiId}/pages/{pageId}/restore/{revisionId}`

### Community and moderation
- `POST /wikis/{wikiId}/discussions`
- `POST /wikis/{wikiId}/discussions/{threadId}/posts`
- `POST /reports`
- `GET /wikis/{wikiId}/moderation/queue`
- `POST /wikis/{wikiId}/moderation/actions`

### Media
- `POST /wikis/{wikiId}/media/upload-intent`
- `POST /wikis/{wikiId}/media/{mediaId}/complete`
- `DELETE /wikis/{wikiId}/media/{mediaId}`

These are proposed resource groups, not permission to implement all endpoints immediately. Exact schemas and endpoint behavior are defined alongside each stage.

## 3a. Stage 06 implementation note

The implemented content routes are under `/api/v1/wikis/{wikiId}`: pages
(`GET`, `POST`, `GET/PATCH` by id, `preview`, `submit`, `changes`, `publish`,
`archive`, `revisions`, `revisions/{revisionId}`, `revisions/{revisionId}/diff`,
and `restore/{revisionId}`), categories, and tags. Public reads use
`/api/v1/public/wikis/{slug}/pages` and
`/api/v1/public/wikis/{slug}/pages/{pageSlug}` and expose only the published
revision of an active, non-private Wiki. All mutating routes require a session and
a tenant-scoped page permission; non-members receive 404 and insufficient roles
receive 403. See `docs/adr/0007-content-model-and-safe-rendering.md`.

## 3b. Stage 12 Wiki export

`GET /api/v1/wikis/{wikiId}/export` returns a versioned JSON archive for owners
and admins with the `wiki:export` permission. The document has
`format: "kuroha.wiki-archive"` and `formatVersion: 1`; it contains Wiki
metadata, categories and tags, and every non-deleted page with its current
revision and, when published, its published revision. Markdown source and
sanitized HTML are included, as are author display names. Internal UUIDs and
binary media are omitted.

The response is bounded to 1,000 pages and 10 MiB of UTF-8 JSON; either limit
returns 413 `WIKI_EXPORT_TOO_LARGE`. It sets an attachment filename based on the
Wiki slug and export date plus `Cache-Control: private, no-store`, and exposes
`Content-Disposition` through CORS. A successful export writes
`wiki.exported` with the format version, page count, and `includesDrafts: true`.
Non-members receive 404; members without the permission receive 403. Import is
not implemented. See `docs/adr/0014-wiki-archive-format.md`.

## 4. Authorization

Every endpoint must declare:
- authentication requirement;
- platform or tenant scope;
- required permission;
- resource ownership checks;
- visibility rules;
- rate-limit class;
- audit requirement;
- cache policy.

## 5. API versioning

Prefer additive compatible changes within v1. Breaking changes require a new version or a documented migration window. Deprecations must include telemetry and a removal date approved by the owner.

## 3b. Stage 07 implementation note

Media: `POST /api/v1/wikis/{wikiId}/media/intents` returns a scoped 15-minute upload path; `PUT /api/v1/media/uploads/{token}` accepts raw image bytes; `GET /api/v1/wikis/{wikiId}/media` lists ready assets; `DELETE /api/v1/wikis/{wikiId}/media/{assetId}` soft-deletes; `GET /api/v1/public/wikis/{slug}/media/{assetId}` delivers only active public/unlisted Wiki media with no-store headers. Search: `GET /api/v1/public/search`, `GET /api/v1/public/wikis/{slug}/search`, and authenticated `POST /api/v1/wikis/{wikiId}/search/reindex`. Search joins authoritative page and Wiki state on every query. See `docs/adr/0008-media-and-search.md`.

## 3c. Stage 08 implementation note

Discussions: public `GET /api/v1/public/wikis/{slug}/discussions`; member routes `POST /api/v1/wikis/{wikiId}/discussions` and `POST .../discussions/{threadId}/posts`; settings `GET/PATCH /api/v1/wikis/{wikiId}/community/settings`. Reports: `POST /api/v1/reports`; moderation `GET /api/v1/wikis/{wikiId}/moderation/reports` and `POST .../reports/{reportId}/actions`. Notifications: `GET /api/v1/notifications`, `GET/PATCH /api/v1/notifications/preferences`, `POST /api/v1/notifications/{id}/read`, `POST /api/v1/notifications/read-all`. All bodies are validated; community actions are rate-limited and moderation actions write audit events. See `docs/adr/0009-community-and-moderation.md`.

## 3d. Stage 09 implementation note

Platform: `GET /api/v1/platform/session`, `GET /api/v1/platform/overview`, `GET /api/v1/platform/tenants`, `GET /api/v1/platform/tenants/{wikiId}`, `POST /api/v1/platform/tenants/{wikiId}/lifecycle`, and staff `GET/POST /api/v1/platform/staff` plus `PATCH /api/v1/platform/staff/{userId}`. Audit: `GET /api/v1/platform/audit`, `GET /api/v1/platform/audit/actions`, and `GET /api/v1/platform/audit/verification`. Access review: `GET/POST /api/v1/platform/access-review`. Support: `GET /api/v1/platform/support-access`, `POST /api/v1/platform/wikis/{wikiId}/support-access`, `POST /api/v1/platform/support-access/{grantId}/revoke`, and `GET /api/v1/platform/wikis/{wikiId}/support-view`. Flags: `GET /api/v1/public/features`, `GET/POST /api/v1/platform/feature-flags`, `PATCH /api/v1/platform/feature-flags/{key}`, and `PUT/DELETE /api/v1/platform/feature-flags/{key}/overrides/{wikiId}`. Every platform route requires an active platform role and a specific permission. See `docs/adr/0010-platform-administration.md`.

The platform audit list accepts optional `action`, `actorUserId`, `wikiId`, `targetType`, ISO-8601 `from`/`to` (both inclusive), `cursor`, and `limit` (clamped to 1-200). It returns `{events, nextCursor, total}`; `total` counts every event matching the effective filters and ignores `cursor` and `limit`. The cursor is bound to the effective filter set but not the page size. Cursors are HMAC-signed with
`CURSOR_HMAC_SECRET`, so a changed payload is rejected. Reusing a cursor with
different filters returns 400 `AUDIT_CURSOR_MISMATCH`; a malformed or tampered
cursor returns 400 `AUDIT_CURSOR_INVALID`; invalid dates or a reversed range
return 400 `AUDIT_FILTER_INVALID`. See `docs/reports/STAGE_11_PLATFORM_AUDIT_PAGINATION.md`.

## 3e. Stage 10 implementation note

Operations endpoints: `GET /api/v1/health` is liveness; `GET /api/v1/health/ready` checks the database and returns 503 when unavailable; `GET /api/v1/metrics` returns Prometheus text and requires `Authorization: Bearer <METRICS_TOKEN>` when the token is configured. Request logs are JSON lines with request ID, method, route pattern, status, and duration; they omit query strings, cookies, bodies, and content. See `docs/adr/0011-enterprise-operations.md`.

## 3f. Stage 11 implementation note

Beta feedback: `POST /api/v1/feedback` accepts `{category, message, pagePath?}` from a signed-in user and is limited to five reports per rolling hour. Categories are `bug`, `usability`, `accessibility`, `performance`, `content`, and `other`; messages are plain text of 10-4000 characters. Platform triage: `GET /api/v1/platform/feedback?status=` and `PATCH /api/v1/platform/feedback/{feedbackId}` with `{status, triageNotes?}` require `platform:feedback_manage`. Triage writes `platform.feedback_triaged` without copying the message. See `docs/adr/0012-beta-operations.md`.

Request origin rule: `POST`, `PUT`, `PATCH`, and `DELETE` requests whose `Origin` header is present must match `WEB_ORIGIN` or one of `TRUSTED_ORIGINS`; otherwise the API returns 403 `CSRF_ORIGIN_REJECTED`. Requests without an `Origin` still require a valid session. Local `*.localhost` origins are accepted only outside production. Production web responses send an enforcing Content Security Policy; development sends it report-only.

## 3g. Stage 11 hardening note

Two-factor authentication is TOTP with backup codes. Enrolment, verification, and
disablement use the Better Auth endpoints under `/api/auth/two-factor/*`; the web
account page wraps them. The API does not expose its own MFA enrolment routes.

Passkeys use the Better Auth plugin endpoints under `/api/auth/passkey/*`
(list, register, delete, authenticate). The browser origin and RP ID default to
`NEXT_PUBLIC_APP_URL` and can be pinned with `PASSKEY_RP_ID` and
`PASSKEY_ORIGIN`. Passkey sign-in creates a normal session; it does not bypass
the MFA-required checks below.

When `REQUIRE_PLATFORM_MFA=true`, platform routes return 403
`PLATFORM_MFA_REQUIRED` for an active platform staff member whose account has not
enabled two-factor authentication. Platform routes also reject a session older than
`PLATFORM_SESSION_MAX_AGE_SECONDS` (default 43,200) with 401
`PLATFORM_SESSION_EXPIRED`; a session without a usable creation time returns 401
`PLATFORM_SESSION_INVALID`. When `REQUIRE_WIKI_OWNER_MFA=true`, privileged
Wiki actions by an owner or admin (Wiki settings, membership, domains, lifecycle,
page review/publish, media management, search reindex, community moderation and
settings) return 403 `WIKI_MFA_REQUIRED` until the account enables it. Creating a
Wiki stays available so a new owner can reach the account settings that enable
MFA. Production configuration rejects a missing or false flag.

Beta feedback retention defaults to 180 days. `FEEDBACK_RETENTION_DAYS` controls
`pnpm --filter @kuroha/api db:prune-feedback`, which deletes only `resolved` and
`dismissed` reports older than the cutoff. The job is not scheduled yet; see
`docs/operations/EXTERNAL_BLOCKERS.md`. `pnpm --filter @kuroha/api audit:verify`
checks the audit hash chain and exits non-zero when it is broken.

A step-up challenge re-confirms the account before privileged mutations.
`GET /api/v1/auth/step-up` returns `{active, expiresAt, scopes}` for the current
session; `scopes` lists the exact permission scopes currently active. `GET
/api/v1/auth/step-up/methods` returns `{methods}` with only the methods that the
account can use: `password`, `totp`, and/or `passkey`, in that order. `POST`
accepts exactly one of `{password}` or `{code}`, where `code` is a six- to
eight-digit authenticator (TOTP) code, plus a required `scope` from the
`STEP_UP_SCOPES` catalog in `@kuroha/contracts` (the union of every platform and
Wiki permission, with labels from the same package). A missing scope is a `VALIDATION_ERROR`; an
unknown scope returns 400 `STEP_UP_SCOPE_INVALID`; an empty scope is rejected the
same way. The grant is bound to that permission. Grants expire after
`STEP_UP_TTL_SECONDS` (60-3600, default 600). `DELETE` revokes only the current
session's grants and deletes its in-flight passkey challenges, is idempotent, and
writes `auth.step_up_revoked` when a grant existed. A password change or reset,
disabling two-factor authentication, removing a passkey, or regenerating backup
codes also deletes every step-up grant and pending passkey challenge for the
account, not only the current session. The cleanup and its
`auth.step_up_revoked` audit row (with the triggering action and removed count)
are best-effort and never fail the credential change. The code path forwards the
raw session cookie to Better Auth
`POST /api/auth/two-factor/verify-totp`; the API never decrypts or stores the
TOTP secret. Passkey confirmation uses
`POST /api/v1/auth/step-up/passkey/options` with a required `{scope}` body, which
creates a one-time challenge bound to the session and that scope, then
`POST /api/v1/auth/step-up/passkey/verify` with
`{response}`. A session may hold up to five in-flight challenges, so concurrent
guarded actions can each request confirmation without replacing one another; each
challenge is consumed independently, selected by the `challenge` in
`response.response.clientDataJSON`. The API verifies the assertion with
`@simplewebauthn/server`
against the credential owned by the authenticated user, requires user
verification, and updates the signature counter. The challenge expires after five
minutes and is consumed even when verification fails. Errors: 400
`STEP_UP_PASSKEY_UNAVAILABLE` when the account has no passkey, 400
`STEP_UP_PASSKEY_CHALLENGE_INVALID` when the challenge is missing or expired, and
401 `STEP_UP_PASSKEY_INVALID` for an unknown credential or invalid assertion.
When `REQUIRE_PLATFORM_STEP_UP=true`,
non-GET platform routes return 403 `STEP_UP_REQUIRED` without an active grant.
When `REQUIRE_WIKI_STEP_UP=true`, the same applies to privileged Wiki mutations
(settings, membership, domains, lifecycle, page review/publish, media,
search reindex, community moderation and settings). Guards pass the required
permission as the scope, and a grant matches only when its stored scope is exactly
that permission. There is no wildcard grant: every confirmation names one
permission, and a guarded mutation without a declared permission is denied rather
than satisfied by an unrelated grant. The 403 body includes the required `scope`
so a client can confirm that exact permission and retry; the web app opens a
confirmation dialog, requests that scope, and retries the original request once.
Errors: 400
`STEP_UP_METHOD_REQUIRED` when both credentials are supplied (supplying neither
fails DTO validation with `VALIDATION_ERROR`), 400 `STEP_UP_UNAVAILABLE` when no
password is set or the session cookie is missing, 503 `STEP_UP_UNAVAILABLE` when
the auth service is unreachable, 400 `STEP_UP_TOTP_UNAVAILABLE` when the account
has not enabled TOTP, 401 `STEP_UP_INVALID_CREDENTIALS` or `STEP_UP_INVALID_CODE`,
and 429 `STEP_UP_RATE_LIMITED` or `STEP_UP_TOTP_LOCKED`. `STEP_UP_RATE_LIMITED`
covers both the local limit of ten attempts per account in 15 minutes and an
upstream Better Auth limit on authenticator verification; when a window is known,
the body includes `retryAfterSeconds` and the response carries `Retry-After`.
`STEP_UP_TOTP_LOCKED` follows repeated wrong authenticator codes. Production
requires both flags.
See `docs/reports/STAGE_11_STEP_UP.md` and
`docs/reports/STAGE_11_STEP_UP_TOTP.md`.

`GET /api/v1/auth/security-events` returns the current account's authentication
history as `{events:[{id,action,metadataRedacted,createdAt}],nextCursor,total}`,
newest first. `total` is the number of matching events for the current filters and
does not change when a cursor is supplied. It requires a session, reads only rows where `actor_user_id` is the
caller, and includes only `auth.*` actions (password, passkey, OIDC, TOTP, and
backup-code sign-ins; session ends; password changes and resets; email
verification; factor changes; and step-up events). `auth.step_up` metadata is
`{method, scope}`; the account UI names the permission the confirmation unlocked.
`auth.session_ended` is deliberately generic: it records that a session row was
deleted, not whether that came from sign-out, revocation, password-reset cleanup,
or expiry. The default page size is 25 and no page exceeds 100; pass the returned
`nextCursor` as `?cursor=` to load older events. `?category=` filters by `all`
(default), `sign-in`, `session`, `password`, `email`, `mfa`, `passkey`, or
`step-up`; the `password` category includes both password changes and password
resets, and `email` holds completed address verifications. `?from=` and `?to=`
accept ISO 8601 timestamps: `from` is inclusive and `to` is exclusive. Both are
optional and compose with the category and cursor. A range whose start is not
before its end returns 400 `SECURITY_EVENT_RANGE_INVALID`. An unknown category or
invalid timestamp fails validation with 400. A cursor is bound to the caller and
the effective category and date range; page size is not part of the binding, so
the page size may change between pages. Presenting a cursor with different
filters returns 400 `SECURITY_EVENT_CURSOR_MISMATCH`. Cursors are HMAC-signed
with `CURSOR_HMAC_SECRET`; `CURSOR_HMAC_SECRET_PREVIOUS` keeps earlier cursors
valid during rotation. A malformed or tampered cursor returns 400
`SECURITY_EVENT_CURSOR_INVALID`. The endpoint does not expose
other users' events or Wiki activity. See
`docs/reports/STAGE_11_SECURITY_HISTORY.md`,
`docs/reports/STAGE_11_SECURITY_HISTORY_FILTERS.md`,
`docs/reports/STAGE_11_SECURITY_HISTORY_DATES.md`,
`docs/reports/STAGE_11_SECURITY_HISTORY_CURSOR.md`, and
`docs/reports/STAGE_11_SECURITY_HISTORY_TOTAL.md`.
