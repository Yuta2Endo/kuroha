# KUROHA — Enterprise Documentation

**Product:** KUROHA Independent Wiki Network  
**Domain:** `kuroha.org`  
**Edition:** Enterprise  
**Version:** 1.0  
**Status:** Stage 11 beta and stabilization complete locally, including the first round of production-blocker closure: TOTP two-factor authentication enforced for platform staff and privileged Wiki actions, passkey registration and sign-in, a password step-up challenge for privileged mutations, a nonce-based production CSP, feedback retention tooling, Prometheus alert rules, audit-chain CI verification, and hardening documentation. Multi-target container images and a local staging compose topology are included; no real environment is deployed. PostgreSQL RLS is enforced locally with a non-owner runtime role, forced policies, and app-role test runs. Public launch is not approved. Not deployed.

## Current implementation status

Stage 01 established the application boundaries, design system, responsive
shell, and quality gates. Stage 02 added the portal experience over typed
fixtures: discovery, Wiki previews, categories, search, community, informational
pages, route metadata, and complete loading/empty/unavailable states. Stage 03
added Better Auth email/password identity, verified sessions, recovery, profiles,
preferences, session management, a Resend delivery path with a development
outbox, and an optional generic OIDC provider. Stage 04 added the tenant
foundation: Wiki lifecycle, host-derived tenant context, memberships and roles,
custom-domain verification challenges, and append-only audit events. Stage 05
added the Wiki workspace: public Wiki identity pages, constrained theme settings,
visibility-aware public access, and local subdomain routing. Stage 06 added the
content engine: tenant-scoped pages and revisions, draft/review/publish/archive
lifecycle, server-rendered sanitized Markdown, categories and tags, restore and
diff, a public article reader, an authenticated editor, and revision history.
Stage 07 added media and search: short-lived upload intents, image validation and
WebP normalization, tenant-checked media delivery, same-origin media proxying,
PostgreSQL full-text indexing, global and Wiki-scoped search, reindex tooling,
and editor image upload. Stage 08 added community and moderation: page talk
threads, sanitized replies, reason-coded reports, moderation queues with audited
hide/restore/lock/resolve actions, in-app notifications with preferences, and
per-Wiki discussion/report switches. Stage 09 added platform administration:
tenant lifecycle operations, time-boxed support access with break-glass alerts,
a hash-chained audit explorer with verification, privileged access reviews, and
feature flags with deterministic rollouts and tenant overrides. Stage 10 added
enterprise operations: structured request logs, Prometheus metrics, separate
liveness and database readiness, backup and guarded restore tooling, a verified
restore drill, reproducible load-test evidence, CI dependency and secret checks,
incident runbooks, and a release-readiness review. Stage 11 added beta and
stabilization work: a working `/create` flow, `/feedback` intake with a
permissioned platform triage queue, unsafe-request origin checks, an enforcing
production CSP with a derived API origin, performance indexes, an internal
security review, and updated beta-readiness documentation. The first
production-blocker closure round added TOTP two-factor authentication, passkey
registration and sign-in, server-side MFA enforcement for platform staff and
privileged Wiki actions, a password, TOTP, or passkey step-up challenge for
privileged mutations, a nonce-based
production CSP, feedback retention tooling, Prometheus alert rules, audit-chain
CI verification, and enforced PostgreSQL RLS with request, public, and scoped
platform contexts behind a non-owner runtime role. A multi-target Dockerfile and a local
staging compose topology now build the same web, API, and worker artefacts
without deploying them.

Email notifications, staging/production deployment, and managed backups
with approved RPO/RTO are not implemented. The beta gate records production
blockers; public launch is not approved.

| Area | Current state |
|---|---|
| Web | Next.js 16 App Router portal, `/w/[slug]` Wiki home/settings/search, public article reader, page editor, and revision history |
| API | NestJS 11 service with health, session-aware `/users/me`, Wiki lifecycle, members, domains, audit, tenant context, themes, public Wiki identity, pages, revisions, taxonomy, media, search, community, feedback, and platform administration |
| Worker | Node.js process with a typed heartbeat and graceful shutdown |
| Identity | Better Auth 1.7.29 on PostgreSQL 18: Argon2id credentials, signed opaque sessions, verification, recovery, rate limits, profiles, and session revocation |
| Tenancy | Host-derived tenant context, Wiki lifecycle, membership and role matrix, custom-domain challenge verification, append-only audit |
| Workspace | Wiki identity page, constrained accent/color/typography/layout theme, visibility-aware public access, owner/admin settings |
| Content | Controlled Markdown pages, immutable revisions, draft/review/changes/publish/archive, restore, diff, categories, tags, and sanitized public rendering |
| Media | Scoped upload intents, signature checks, sharp WebP normalization and thumbnails, tenant-checked delivery, editor upload |
| Search | PostgreSQL full-text projection, authoritative tenant/visibility joins, global and Wiki-scoped search, reindex endpoint and script |
| Community | Page talk threads, sanitized replies, per-Wiki discussion/report switches, member posting |
| Moderation | Reason-coded reports, moderator queue, hide/restore/lock/resolve/dismiss/escalate actions, append-only moderation audit |
| Notifications | Recipient-scoped in-app notifications for replies and moderation actions, user preference, no email delivery |
| Platform admin | Tenant lifecycle operations, staff role matrix, access review findings and records, audit explorer, feature flags |
| Support access | Reason-coded, time-boxed standard and break-glass grants, read-only support view, break-glass notifications |
| Audit integrity | SHA-256 hash chain with sequence, previous hash, event hash, and a verification endpoint |
| Feature flags | Global flags, deterministic percentage rollouts, public flag projection, and per-tenant overrides |
| Observability | Structured JSON request logs, Prometheus metrics with optional bearer protection, liveness, database readiness, and alert rule definitions |
| Recovery | Custom-format backups, guarded restore, automated restore drill with count and audit-chain verification, and a proposed RPO/RTO policy |
| Operations | Reproducible load tests, capacity report, incident runbooks, feedback retention pruning, and release-readiness checklist |
| Beta feedback | Authenticated `/feedback` intake with categories and page paths, rate limiting, and a permissioned platform triage queue with audited status changes |
| Request security | Origin allowlist for unsafe API methods, `SameSite=Lax` session cookies, Helmet headers, and an enforcing nonce-based production CSP |
| Authentication hardening | TOTP enrolment with backup codes, passkey registration and sign-in, server-side MFA enforcement, and a password, TOTP, or passkey step-up challenge for privileged mutations |
| Beta program | Named-cohort plan, triage priorities, disclosed limitations, and public-launch exit criteria |
| Email | Resend when `RESEND_API_KEY` is configured; a local development outbox otherwise |
| OIDC | Optional generic OIDC provider, enabled only when issuer and client credentials are present |
| Design system | KUROHA NOIR dark/light tokens, Exo 2 + Inter, Lucide icons, accessible primitives |
| Portal content | Typed sample data only in development/demo mode; production builds render empty states and no sample records |
| Tests | Vitest unit tests, Jest + Supertest API tests, and Playwright/axe browser checks |
| CI | GitHub Actions on Node 26.13.0 with PostgreSQL 18, dependency audit, secret scan, audit-chain verification, and E2E |
| Packaging | Multi-target Dockerfile for web, API, and worker; local staging compose topology with migrations and PostgreSQL |
| Deployment | None. No DNS, hosting, production database, or production change has been made |

The Stage 11 beta review is waiting for the owner decision on public launch.
Public launch is not approved.

## Product statement

KUROHA is a multi-tenant platform where people and communities create, publish, govern, and discover independent encyclopedias. Each Wiki has its own identity, administrators, contributors, content, settings, visibility rules, and optional domain while participating in the KUROHA discovery network.

## Technology

| Layer | Choice |
|---|---|
| Web | Next.js 16.5.0, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5 |
| API | NestJS 11.2.12, Express 5, Zod contracts, Helmet |
| Database | PostgreSQL 18, `pg` 8.23.1, hand-written SQL migrations |
| Tenancy | Shared schema with explicit `wiki_id`, composite membership/role FKs, host-derived context, and audit triggers |
| Identity | Better Auth 1.7.29, `@node-rs/argon2` 2.2.2, Resend 6.41.0, optional generic OIDC |
| Content | Controlled Markdown with markdown-it 15.0.3, server-side sanitize-html 2.17.0, immutable PostgreSQL revisions |
| Media | sharp 0.35.6, WebP normalization, local filesystem behind a storage boundary, same-origin proxy |
| Search | PostgreSQL 18 full-text search with a generated `simple` `tsvector` and authoritative tenant joins |
| Community | PostgreSQL discussion threads/posts, sanitized Markdown, reports, moderation actions, in-app notifications, per-Wiki policy |
| Worker | Node.js 26, TypeScript, tsx |
| Shared | pnpm 12.16.1 workspace, `@kuroha/ui`, `@kuroha/config`, `@kuroha/contracts` |
| Tests | Vitest 5, Testing Library, Jest + Supertest for the API, Playwright 1.65 + axe-core |
| CI | GitHub Actions on Node 26.13.0 with PostgreSQL 18 |

NestJS is intentionally pinned to 11.x at this stage. NestJS 12 is ESM-only and
did not work with the CommonJS/`ts-jest` API setup; the reason and revisit
conditions are recorded in `docs/adr/0001-stack.md`.

## Repository layout

```text
apps/
  web/        Next.js portal and account surfaces
  api/        NestJS HTTP API and SQL migrations
  worker/     background worker
packages/
  config/     brand and navigation constants
  contracts/  Zod schemas and shared types
  ui/         design tokens and React primitives
docs/         product, architecture, ADRs, security, and stage reports
.github/      CI workflow
```

Architecture decisions are recorded in:

- `docs/adr/0001-stack.md` — web, API, and worker as separate processes
- `docs/adr/0002-repository-shape.md` — pnpm workspace layout and dependency rules
- `docs/adr/0003-identity-and-sessions.md` — superseded custom identity design retained for history
- `docs/adr/0004-better-auth-and-resend.md` — Better Auth, Resend, and optional generic OIDC
- `docs/adr/0005-tenant-model-and-host-resolution.md` - tenant boundary, roles, and host resolution
- `docs/adr/0006-wiki-workspace-and-theme-model.md` - Wiki identity, constrained themes, and local subdomain routing
- `docs/adr/0007-content-model-and-safe-rendering.md` - pages, immutable revisions, Markdown sanitization, and lifecycle
- `docs/adr/0008-media-and-search.md` - media storage, upload lifecycle, tenant-checked delivery, and search projection
- `docs/adr/0009-community-and-moderation.md` - discussions, reports, moderation actions, notifications, and abuse limits
- `docs/adr/0010-platform-administration.md` - platform roles, support access, audit chain, access reviews, and feature flags
- `docs/adr/0011-enterprise-operations.md` - logs, metrics, readiness, backups, load tests, CI security, and release review
- `docs/adr/0012-beta-operations.md` - feedback, origin checks, production CSP, and performance indexes
- `docs/adr/0013-production-hardening.md` - MFA enforcement, nonce CSP, feedback retention, RLS staged plan, and external blockers

## Local development

Prerequisites:

- Node.js **26.13.0** (see `.nvmrc`)
- pnpm **12.16.1** (declared through `packageManager`)
- PostgreSQL 18 for the API. Docker Desktop is one option; an existing local
  PostgreSQL instance works too.

Install and run:

```bash
pnpm install
```

Create the local databases and configure the API:

```bash
# Example with Docker; use your own credentials in real environments.
docker run --name kuroha-postgres \
  -e POSTGRES_USER=kuroha \
  -e POSTGRES_PASSWORD=kuroha_local_dev \
  -e POSTGRES_DB=kuroha \
  -p 5432:5432 -d postgres:18

# Create the test database used by API integration tests.
docker exec kuroha-postgres createdb -U kuroha kuroha_test

cp .env.example apps/api/.env
cp .env.example apps/web/.env.local
# Keep the API section in apps/api/.env and the Web section in
# apps/web/.env.local; generate a unique BETTER_AUTH_SECRET for local use.
pnpm --filter @kuroha/api db:migrate
pnpm dev
```

Migrations `001_identity.sql` and `002_better_auth.sql` cover the retired custom
identity schema and the active Better Auth schema. `003_tenancy.sql` and
`004_audit_fk_restrict.sql` add the tenant tables, role relationships, domains,
and append-only audit events. `005_wiki_themes.sql` adds constrained Wiki themes.
`006_content.sql` adds pages, immutable revisions, categories, and tags.
`007_media_search.sql` adds media assets and the full-text search projection.
`008_community.sql` adds discussions, reports, moderation actions, notifications,
and per-Wiki community settings. `009_notification_preferences.sql` adds the
in-app notification toggle. `010_platform_admin.sql` adds platform staff,
support access grants, access reviews, feature flags, notification types, and
the audit hash chain. No production data exists, so no user migration was
required.

Services:

- Web: <http://localhost:3000>
- API health: <http://localhost:3001/api/v1/health>
- API readiness: <http://localhost:3001/api/v1/health/ready>
- API metrics: <http://localhost:3001/api/v1/metrics> (set `METRICS_TOKEN` to require a bearer token)
- Worker: logs a heartbeat every 30 seconds

Operational tooling:

```bash
pnpm --filter @kuroha/api db:backup
pnpm --filter @kuroha/api db:restore --file <backup.dump>
pnpm --filter @kuroha/api db:drill
pnpm --filter @kuroha/api db:prune-feedback
pnpm --filter @kuroha/api audit:verify
pnpm audit:prod
pnpm security:secrets
pnpm load:test
```

Container images and a local staging topology:

```bash
docker build --target api -t kuroha-api .
cd deploy/compose
cp .env.staging.example .env   # then set generated secrets
docker compose -f staging.compose.yml up --build -d
```

The compose topology runs PostgreSQL, migrations, API, web, and worker on
`localhost:8080` and `localhost:8081`. It is HTTP-only, has no object storage or
antivirus, and must not hold real data. See `deploy/compose/README.md` and
`docs/handover/DEPLOYMENT.md`.

Environment files are documented in `.env.example`. Local secrets belong in
`apps/api/.env` and `apps/web/.env.local`, both ignored by Git. Do not commit
secrets.

The portal uses typed sample data only in development/demo mode.
`NEXT_PUBLIC_DEMO_MODE` defaults to true outside production, and the UI displays
a visible demo banner. A production build without that flag renders “not
connected” alerts and empty states instead of sample content. Card counts are
derived from the sample records; there are no fabricated production metrics or
claims of live data.

Email delivery uses Resend when `RESEND_API_KEY` is present. Without it,
verification and recovery links are captured in the development outbox at
<http://localhost:3000/dev/outbox> and shown by the forms when
`AUTH_DEV_EXPOSE_TOKENS=true`. This flag must remain false outside local
development. A live Resend sender has not been configured or tested. See
`docs/reports/STAGE_03_REPORT.md` and `docs/adr/0004-better-auth-and-resend.md`.

## Quality gates

Run the same gates locally that CI runs. Stop any running `pnpm dev` servers
first: Playwright starts its own API and web servers against `kuroha_test` and
refuses to reuse an existing process.

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:api
pnpm audit --prod --audit-level high
pnpm security:secrets
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Verified locally on 2026-12-04:

- `pnpm format:check` — clean.
- `pnpm lint` — clean.
- `pnpm typecheck` — all 7 workspace projects pass.
- `pnpm test` — 5 test files, 17 tests pass.
- `pnpm test:api` - 10 API test suites, 48 tests pass, including cross-tenant
  negative cases, theme isolation, host-resolution fail-closed checks, the full
  page lifecycle, revision immutability, sanitization, publish/restore,
  taxonomy, media access control, upload rejection, search leakage checks,
  discussion/report/moderation flows, notification ownership, rate limits,
  platform role boundaries, tenant lifecycle audit, support access expiry and
  revocation, audit-chain verification and tamper detection, access review
  findings, feature-flag kill switches, readiness, protected metrics, beta
  feedback permissions and rate limits, request-origin rejection, and MFA
  enforcement for platform and Wiki administration.
- `pnpm audit --prod --audit-level high` - passes; five moderate advisories
  remain and are not release blockers at the configured threshold.
- `pnpm security:secrets` - passes for tracked files (count reported by the
  command).
- `pnpm build` - Next.js production build succeeds with 46 routes; API and
  worker compile.
- `pnpm test:e2e` - 41 passed, 1 intentionally skipped (desktop run of the
  mobile-menu test). The flows cover registration, verification, login, profile
  update, session listing, API session introspection, Wiki creation from the
  form and read-back, two independent Wiki themes, theme settings, local
  subdomain routing, private-Wiki 404, sign-out, recovery, password reset, page
  creation, publishing, public reading, editing, republishing, revision
  comparison, global and Wiki search, image upload, media rendering, talk
  threads, replies, moderation queue loading, notification centre, beta feedback
  submission, beta-page axe checks, platform denial, passkey registration and
  passwordless sign-in, and axe checks.
- `pnpm --filter @kuroha/api db:drill` - restored migrations, Wiki, and user
  counts match the source; audit chain valid.
- `pnpm load:test` - the Stage 11 local run passed the configured error and p95
  thresholds; see `docs/reports/STAGE_11_PERFORMANCE_REPORT.md`.
- Production smoke — `/`, `/discover`, and `/search?q=anime` return 200 without
  sample records when demo mode is disabled.

The GitHub Actions workflow has not run remotely because this repository has
not been pushed. The local commands match the workflow steps.

## Security and accessibility baseline

Stages 01-11 include:

- Security headers on web responses, including an enforcing production Content
  Security Policy with a derived API origin and production-only HSTS;
  development keeps a report-only policy so HMR works.
- No inline theme script and no secrets in the repository. Article HTML reaches
  the browser only after server-side Markdown rendering and sanitization; raw
  HTML, scripts, event handlers, and unsafe URL schemes are rejected.
- A preview `noindex, nofollow` policy, a disallow-all `robots.txt`, and a
  sitemap for the portal routes.
- API Helmet headers, an explicit CORS origin, request validation, request IDs,
  and a session guard that validates against the Better Auth service rather than
  trusting a client-supplied identity.
- Better Auth email/password identity with Argon2id hashing, signed HttpOnly
  `SameSite=Lax` session cookies, trusted-origin checks, and database-backed rate
  limits.
- Single-use verification and recovery tokens delivered through Resend when
  configured; no raw tokens or passwords are logged.
- Generic registration and recovery responses to reduce account enumeration.
- Session listing, individual revocation, logout, and session revocation after a
  password reset.
- Optional generic OIDC with discovery, PKCE, issuer/JWKS validation, and
  nonce/ID-token checks. It is disabled unless provider credentials are set and
  has not been tested against a live provider.
- Tenant context derived from the normalized verified host on the server; a
  caller-supplied Wiki ID is never proof of tenant scope.
- Deny-by-default Wiki permissions, with non-members receiving 404 rather than
  tenant existence or role details.
- Draft, suspended, archived, unverified-domain, and unknown hosts fail closed;
  custom hosts require a verified domain, active TLS state, and an active Wiki.
- Composite membership and role foreign keys, owner protection, append-only
  audit events, and a hashed TXT challenge for custom-domain verification.
- Wiki themes accept only a fixed accent palette, color mode, typography, and
  layout; arbitrary CSS/JS is not accepted, and the API checks accent contrast.
- Public Wiki identity is available only for active public or unlisted Wikis;
  private, draft, and suspended Wikis return 404.
- Public articles expose only the published revision of an active, non-private
  Wiki. Drafts, review submissions, and unpublished edits stay private.
- Page mutations are tenant-scoped and permission-checked. Non-members receive
  404; members without the required page permission receive 403.
- Page revisions are append-only at the database level: update attempts fail,
  revision numbers are unique per page, and restore creates a new revision
  without deleting history.
- Published revisions remain public while a newer working revision is prepared;
  publishing switches the public pointer only after an explicit action.
- Markdown is rendered with HTML disabled, a fixed tag/attribute allowlist,
  http/https/mailto links, escaped code, and size/nesting limits. The renderer
  version is stored with every revision.
- Media uploads require a short-lived, single-use token scoped to one Wiki; only
  the token hash is stored. Actual bytes are checked and re-encoded, and
  animated, oversized, non-image, replayed, and signature-positive uploads fail.
- Media delivery joins the asset to authoritative Wiki state. Private, draft,
  suspended, rejected, and deleted assets return 404, and all media responses are
  `no-store`, `nosniff`, and `noindex`.
- Search is a derived projection only. Every query re-checks page publication
  and Wiki status/visibility, so drafts, private Wikis, and suspended Wikis
  cannot leak through a stale index.
- Search queries are length- and result-capped, use `websearch_to_tsquery`, and
  are rebuilt with an authenticated reindex endpoint or a full reindex script.
- Community bodies use the same sanitized Markdown pipeline as articles; raw
  HTML, scripts, and event handlers are escaped or removed before public display.
- Public discussion reads require an active public or unlisted Wiki and a
  published page when the thread is page-scoped. Private and suspended tenants
  return 404.
- Reports are reason-coded, non-self, tenant-scoped, and deduplicated while open.
  Moderation actions require a moderator permission, a reason code, an audit
  record, and notify the affected author.
- Hidden threads and posts disappear from public reads; locked threads remain
  readable but reject replies.
- Notifications are scoped to the recipient, another user receives 404, and the
  in-app preference suppresses new notifications.
- Community thread, post, and report creation use fixed-window per-user limits.
- Platform routes require an active staff role and a specific permission; the
  role matrix is deny-by-default and the last active platform administrator
  cannot be removed through the API.
- Every audit event is append-only and hash-chained; the verification endpoint
  recomputes the chain and reports the first broken sequence.
- Support access is reason-coded, time-boxed, tenant-scoped, and read-only.
  Standard grants last up to 480 minutes; break-glass grants last up to 60
  minutes, notify other platform administrators, and are audited.
- Feature flags support deterministic percentage rollouts and per-tenant
  overrides; the community talk-page kill switch is enforced by both the public
  forum and discussion write APIs.
- Platform administration, support, audit, access review, and flag mutations
  are recorded in the same append-only audit trail.
- API request logs contain request ID, method, route pattern, status, and
  duration; they omit query strings, cookies, request bodies, and content.
- Prometheus metrics can require `METRICS_TOKEN`; readiness is separate from
  liveness and fails closed when the database is unavailable.
- Backup and restore scripts refuse unsafe targets; the restore drill verifies
  row counts and the audit hash chain.
- State-changing API requests with a foreign `Origin` are rejected; requests
  without an `Origin`, such as test clients, still require a session.
- Beta feedback is rate-limited, stored as plain text, rendered as text, and
  readable only by platform staff with `platform:feedback_manage`; triage status
  changes are audited without copying the message.
- TOTP two-factor authentication can be enabled from the account page, and
  `REQUIRE_PLATFORM_MFA` / `REQUIRE_WIKI_OWNER_MFA` reject privileged actions
  with `PLATFORM_MFA_REQUIRED` / `WIKI_MFA_REQUIRED` until it is enabled.
- Passkeys can be registered and removed from the account page and used for
  passwordless sign-in. WebAuthn RP ID and origin default to the public app URL
  and can be set with `PASSKEY_RP_ID` / `PASSKEY_ORIGIN`.
- `REQUIRE_PLATFORM_STEP_UP` / `REQUIRE_WIKI_STEP_UP` require a recent password
  confirmation for privileged mutations; otherwise the API returns 403
  `STEP_UP_REQUIRED`. Grants are session-scoped and expire after
  `STEP_UP_TTL_SECONDS` (default 600).
- The production CSP uses a per-request nonce and `strict-dynamic`, derives
  `connect-src` from the configured API origin, and forbids `unsafe-eval`.
- Resolved and dismissed beta feedback can be pruned after the configured
  retention window; the audit chain can be verified with `audit:verify`.
- Local `{slug}.localhost` routing rewrites only the Wiki home path in
  non-production; settings remain on the canonical portal origin.
- PostgreSQL row-level security is enforced for isolated and tenant tables
  (`beta_feedback`, `notifications`, `notification_preferences`,
  `audit_events`, `wikis`, memberships, content, community, media, search,
  platform bookkeeping). `FORCE ROW LEVEL SECURITY` is on and the API/web
  runtime connects as the non-owner `kuroha_app`; owner credentials are limited
  to migrations, backups, and restore drills. Public read and scoped platform
  contexts are explicit, and unmarked public routes fail closed.
- Demo content gated behind an explicit mode; production builds show empty and
  unavailable states instead of sample records.
- Semantic landmarks, a skip link, visible focus styles, keyboard-operable
  menus, reduced-motion handling, and labelled form controls.
- Automated axe checks for WCAG 2.0/2.1/2.2 A and AA rules on key portal and
  auth routes. This is a baseline, not a complete manual accessibility audit.

Not implemented yet: a production RLS review and managed-database restore
drill (local enforcement and a local restore drill are complete), a live provider-tested OIDC
deployment, a verified production
Resend sender, automated TLS issuance, Wiki invitations, Wiki deletion/retention,
object storage/CDN media delivery, production antivirus, outbox/worker search
indexing, email or push community notifications, moderation appeals/SLAs/bulk
actions, thread editing or deletion, audit retention/export, account
deletion/export, a deployed feedback retention schedule, CSP report collection,
production secret management, managed backup schedules with approved RPO/RTO,
staging and production deployment, distributed tracing, paging, and on-call
ownership.
These are mandatory before any multi-tenant production surface.

## Approved decisions

- Brand: KUROHA NOIR
- Homepage: Portal
- Wiki model: Independent Wiki spaces
- Scope: Enterprise
- Themes: Dark and Light
- Typography: Exo 2 (brand/UI headings), Inter (long-form reading and dense UI where appropriate)
- Icons: Lucide Outline + Filled, plus branded SVG assets
- Primary domain: `kuroha.org`
- Wiki addressing: subdomains such as `anime.kuroha.org`; custom domains are supported by the domain architecture, subject to DNS verification.
- Application shape: Next.js web + NestJS API + worker (Stage 01 owner decision)
- Identity: Better Auth email/password with optional generic OIDC; Resend for verification and recovery (D-09 resolved in Stage 03; see ADR 0004)
- Tenancy: shared PostgreSQL schema with explicit `wiki_id`, host-derived tenant context, and a fixed role matrix (Stage 04; see ADR 0005)
- Workspace: public Wiki identity, constrained theme palette, owner/admin settings, and non-production `{slug}.localhost` routing (Stage 05; see ADR 0006)
- Content: controlled Markdown, immutable revisions, a separate published revision pointer, server-side sanitization, and tenant-scoped page permissions (Stage 06; see ADR 0007)
- Media and search: scoped upload intents, WebP normalization, tenant-checked delivery, PostgreSQL FTS with authoritative joins, and reindex tooling (Stage 07; see ADR 0008)
- Community and moderation: page talk threads, sanitized Markdown, reason-coded reports, audited moderation actions, in-app notifications, and per-Wiki policy (Stage 08; see ADR 0009)
- Platform administration: tenant lifecycle, support access, hash-chained audit explorer, access reviews, and feature flags (Stage 09; see ADR 0010)
- Enterprise operations: structured logs and metrics, readiness, backup/restore drills, load tests, incident runbooks, and release readiness (Stage 10; see ADR 0011)
- Beta operations: Wiki creation form, feedback intake and triage, origin-checked unsafe requests, enforcing nonce CSP, performance indexes, and security review (Stage 11; see ADR 0012)
- Production hardening: TOTP MFA enforcement, passkeys, password/TOTP/passkey step-up, feedback retention, alert rules, audit-chain verification, enforced RLS with a non-owner runtime role, and external blocker register (Stage 11 follow-up; see ADR 0013)

## Documentation map

| File | Purpose |
|---|---|
| `docs/01_PRODUCT_REQUIREMENTS.md` | Product scope, users, requirements |
| `docs/02_INFORMATION_ARCHITECTURE.md` | Sitemap, navigation, URL model |
| `docs/03_SYSTEM_ARCHITECTURE.md` | Application and infrastructure architecture |
| `docs/04_MULTI_TENANCY_AND_DOMAINS.md` | Tenant isolation, subdomains, custom domains |
| `docs/05_DATA_MODEL.md` | Core entities and data rules |
| `docs/06_API_CONTRACT.md` | API conventions and endpoint groups |
| `docs/07_SECURITY_AND_PRIVACY.md` | Threat model and security requirements |
| `docs/08_DESIGN_SYSTEM.md` | KUROHA NOIR tokens and components |
| `docs/09_UI_UX_SPECIFICATION.md` | Screens, responsive behavior, accessibility |
| `docs/10_CONTENT_AND_EDITOR.md` | Editor, revisions, publishing workflow |
| `docs/11_SEARCH_AND_DISCOVERY.md` | Indexing, search, ranking |
| `docs/12_OPERATIONS_AND_DEPLOYMENT.md` | Environments, CI/CD, backups, observability |
| `docs/RELEASE_READINESS.md` | Release checklist and production blockers |
| `docs/BETA_PROGRAM.md` | Beta scope, feedback process, and public-launch exit criteria |
| `docs/security/STAGE_11_SECURITY_REVIEW.md` | Internal security review findings and residual risk |
| `docs/security/RLS_DESIGN.md` | Row-level security design, enforced local rollout, and runtime roles |
| `docs/reports/STAGE_11_RLS_STAGE_B.md` | Stage B RLS policies, verification harness, and remaining stages |
| `docs/reports/STAGE_11_RLS_STAGE_C.md` | Request context, content/community RLS policies, and verification |
| `docs/reports/STAGE_11_RLS_STAGE_D.md` | Public/platform context, audit-chain definer functions, and verification |
| `docs/reports/STAGE_11_RLS_STAGE_E.md` | Forced RLS, non-owner runtime, app-role suites, and restore drill |
| `docs/ACCESSIBILITY_AUDIT.md` | Automated coverage, manual checks, and pre-launch audit procedure |
| `docs/operations/BACKUP_POLICY.md` | Proposed RPO/RTO, retention, and restore policy |
| `docs/operations/EXTERNAL_BLOCKERS.md` | Owner-action blockers with acceptance evidence |
| `docs/reports/STAGE_11_BLOCKER_CLOSURE.md` | First production-blocker closure round and remaining gaps |
| `docs/reports/STAGE_11_DEPLOYMENT_SMOKE.md` | Container image build and local staging smoke evidence |
| `docs/reports/STAGE_11_PASSKEYS.md` | Passkey implementation and verification evidence |
| `docs/reports/STAGE_11_STEP_UP.md` | Password step-up challenge and verification evidence |
| `docs/reports/STAGE_11_STEP_UP_PASSKEY.md` | Passkey assertion step-up and verification evidence |
| `docs/handover/README.md` | Production handover package index for an external team |
| `docs/handover/ARCHITECTURE.md` | Runtime topology, request flows, and failure modes |
| `docs/handover/ENVIRONMENTS.md` | Proposed staging/production topology, DNS, TLS, and network rules |
| `docs/handover/CONFIGURATION.md` | Environment matrix, secrets, validation, and production examples |
| `docs/handover/DEPLOYMENT.md` | Artefact requirements, release order, smoke tests, and rollback |
| `docs/handover/BACKUP_RESTORE.md` | Backup design, restore procedure, and RPO/RTO proposal |
| `docs/handover/OBSERVABILITY.md` | Logs, metrics, alerts, dashboards, and audit verification |
| `docs/handover/SECURITY.md` | Implemented controls, known gaps, and pentest scope |
| `docs/handover/ACCEPTANCE_CHECKLIST.md` | Staging/production acceptance evidence and sign-off |
| `docs/handover/OWNER_DECISIONS.md` | Decisions the owner must make before infrastructure work |
| `docs/runbooks/README.md` | Incident and recovery runbook index |
| `docs/13_QA_AND_ACCEPTANCE.md` | Test strategy and acceptance criteria |
| `docs/14_ROADMAP.md` | Staged delivery plan |
| `docs/opencode/MASTER_PROMPT.md` | Persistent instructions for OpenCode |
| `docs/opencode/STAGE_00_AUDIT.md` | First task: inspect repository, no implementation |
| `docs/opencode/STAGE_PROMPT_TEMPLATE.md` | Template for future stages |
| `docs/DECISIONS_AND_OPEN_QUESTIONS.md` | Decisions to preserve and items to resolve |
| `docs/reports/` | Stage audit and implementation reports, including `STAGE_03_REPORT.md` |
| `docs/security/` | Threat models, including `STAGE_03_THREAT_MODEL.md` |
| `docs/adr/` | Architecture decision records |

## Important implementation rule

This documentation describes the target product. It does **not** prove that any feature, deployment, DNS record, integration, or production control already exists. OpenCode must inspect the repository and report actual state before changing anything.

## Stage gates

- **Stage 00:** repository and architecture audit — complete.
- **Stage 01:** foundation, design system, and portal shell — complete locally.
- **Stage 02:** portal experience — complete locally.
- **Stage 03:** identity and account security with Better Auth, Resend, and optional OIDC — complete locally, awaiting owner review.
- **Stage 04:** tenant and domain foundation - complete locally.
- **Stage 05:** Wiki workspace, theming, and subdomain routing - complete locally.
- **Stage 06:** content engine - complete locally.
- **Stage 07:** media and search - complete locally.
- **Stage 08:** community and moderation - complete locally.
- **Stage 09:** platform administration - complete locally.
- **Stage 10:** enterprise operations - complete locally.
- **Stage 11:** beta and stabilization - complete locally; first production-blocker closure round applied. Public launch not approved; owner decision pending.
- **Stage 12:** first capability (read-only Wiki export) in progress locally; import deferred. No production approval.

Do not implement the whole platform in one pass. Do not deploy, migrate
production data, create DNS records, or spend money without explicit owner
approval.

## License

No license has been selected. Do not assume that the repository is available
for reuse or redistribution until the owner adds a license.
