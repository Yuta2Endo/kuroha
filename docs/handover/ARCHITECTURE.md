# Architecture

- Scope: the system as implemented at commit `373ce9a`
- Note: single-region, single-database design; no queue broker, no object store,
  no external search engine

## Components

| Component | Technology | Responsibility |
|---|---|---|
| Web | Next.js 16.5 (App Router), React 19.3 | Portal, account, Wiki UI, Better Auth host at `/api/auth/*`, controlled media delivery |
| API | NestJS 11.2, Express, `pg` | Product API under `/api/v1`, authorization, tenancy, content, media metadata, search, moderation, platform admin |
| Worker | Node.js process | Heartbeat only; no jobs are consumed yet |
| Database | PostgreSQL 18 | All persistent state, including sessions, audit, and search documents |
| Media | Local filesystem | Uploaded files under `MEDIA_STORAGE_DIR`; metadata in PostgreSQL |
| Email | Resend (optional) | Verification and recovery mail; development outbox otherwise |
| Identity provider | Better Auth + optional generic OIDC | Email/password with TOTP second factor; optional OIDC login |

No Redis, message broker, CDN, object storage, or third-party search service is
integrated. Search is PostgreSQL-based.

## Runtime topology (proposed)

```
            TLS
Internet ─────────► reverse proxy / load balancer
                         │
             ┌───────────┴───────────┐
             ▼                       ▼
        web (Next.js)           api (NestJS)
        /, /w/*,                /api/v1/*
        /api/auth/*                  │
             │                       │
             └──────────┬────────────┘
                        ▼
                  PostgreSQL 18
                        │
                 media volume (api)
```

`apps/worker` can run beside the API; it currently only logs a heartbeat.

## Request flows

### Session validation

1. Browser holds the Better Auth session cookie (HTTP-only, SameSite=Lax).
2. The web app serves `/api/auth/*` and can render authenticated pages.
3. For API calls, the browser sends the cookie to the API origin.
4. `SessionGuard` calls `${AUTH_INTERNAL_URL}/get-session` with the raw cookie.
5. The API builds `request.auth = { user, sessionId, sessionToken }`.

Consequences:

- The API depends on the web app for every authenticated request. A web outage
  is an API authentication outage.
- `AUTH_INTERNAL_URL` must be reachable from the API over the private network.
- There is no local session cache or JWT; revocation is immediate but each call
  costs one internal HTTP round trip.

### Tenancy

- Shared schema. Every tenant-owned row carries `wiki_id`.
- Host resolution maps a subdomain or verified custom domain to a Wiki.
- Authorization is application-enforced: `WikiAccessService` resolves membership
  and roles; platform routes require a platform role and named permission.
- PostgreSQL row-level security is **staged, not enforced**: request, public, and
  scoped platform contexts are wired into the API and policies exist for
  isolated, content, community, media, search, and platform bookkeeping tables.
  The API connects as the database owner, so the policies do not apply at
  runtime. See `docs/security/RLS_DESIGN.md`.

### Content and publishing

- Pages, revisions, categories, tags, and media metadata live in PostgreSQL.
- Markdown is rendered server-side with sanitisation; raw HTML is not trusted.
- Publishing updates `search_documents` in the same transaction.
- Revisions are immutable; restore creates a new revision.

### Media

- Upload is size- and type-limited, then scanned by a signature-based scanner
  (EICAR and common script markers). This is **not** antivirus.
- Files are written to the local filesystem with restrictive permissions.
- Delivery goes through a controlled web route that checks Wiki visibility.
- There is no object-store adapter. Horizontal scaling requires a shared volume,
  and a real deployment should replace this layer.

### Search

- PostgreSQL table `search_documents` with full-text matching.
- Global and per-Wiki search endpoints read that table.
- `pnpm --filter @kuroha/api search:reindex` rebuilds the index.
- No external index; relevance tuning is limited.

### Audit

- `audit_events` is append-only and hash-chained.
- `audit_verify_chain()` recomputes the chain and reports the first broken
  sequence.
- `audit:verify` runs it from CI and should run on a schedule in production.
- Platform actions, support access, access reviews, flags, and feedback triage
  are recorded there.

## Data model summary

Core tables:

- identity: `"user"`, `session`, `account`, `verification`, `twoFactor`;
- tenancy: `wikis`, `wiki_domains`, `wiki_memberships`,
  `wiki_role_assignments`;
- content: `pages`, `page_revisions`, `page_categories`, `page_tags`;
- media and search: `media_assets`, `search_documents`;
- community: `discussion_threads`, `discussion_posts`, `content_reports`,
  `moderation_actions`, `notifications`;
- platform: `platform_staff`, `support_access_grants`, `platform_access_reviews`,
  `feature_flags`, `feature_flag_overrides`;
- operations: `audit_events`, `audit_chain_state`, `beta_feedback`,
  `auth_rate_limits`.

Migrations live in `apps/api/db/migrations`, are forward-only, and are applied
transactionally by `apps/api/scripts/migrate.mjs`.

## Failure modes

| Failure | Effect | Mitigation |
|---|---|---|
| Web down | API authentication fails; portal unavailable | Restore web first; alert on both services |
| API down | Portal read/write fails; static pages may still render | Load balancer health checks on `/api/v1/health/ready` |
| Database down | Readiness fails; all writes fail | Managed HA database; restore runbook |
| Media volume lost | Images and files disappear; metadata remains | Back up media separately; object storage migration |
| Audit chain broken | Integrity incident | Stop privileged changes, preserve database, investigate |
| Email provider down | Verification and recovery blocked | Secondary provider or manual support procedure |
| Session endpoint slow | Every authenticated API call slows | Cache strategy or token-based validation (follow-up) |
