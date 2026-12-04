# KUROHA — Enterprise Documentation

**Product:** KUROHA Independent Wiki Network  
**Domain:** `kuroha.org`  
**Edition:** Enterprise  
**Version:** 1.0  
**Status:** Stage 03 identity and account security complete locally; awaiting owner review. Not deployed.

## Current implementation status

Stage 01 established the application boundaries, design system, responsive
shell, and quality gates. Stage 02 added the portal experience over typed
fixtures: discovery, Wiki previews, categories, search, community, informational
pages, route metadata, and complete loading/empty/unavailable states. Stage 03
added email/password identity, verified sessions, recovery, profiles,
preferences, and session management.

No stage implements tenant membership, Wiki roles, content editing, live search,
media, moderation, custom domains, or production deployment.

| Area | Current state |
|---|---|
| Web | Next.js 16 App Router portal with home, discovery, Wiki previews, categories, community, search, create, about, help, legal, and working account routes |
| API | NestJS 11 service with health, CSRF, registration, login, logout, verification, recovery, profile, and session endpoints |
| Worker | Node.js process with a typed heartbeat and graceful shutdown |
| Identity | PostgreSQL 18 identity schema, Argon2id passwords, opaque server-side sessions, CSRF and Origin guards, rate limits, and auth events |
| Design system | KUROHA NOIR dark/light tokens, Exo 2 + Inter, Lucide icons, accessible primitives |
| Content | Typed sample data only in development/demo mode; production builds render empty states and no sample records |
| Tests | Vitest unit tests, Jest + Supertest API tests, and Playwright/axe browser checks |
| CI | GitHub Actions workflow with a PostgreSQL service for format, lint, typecheck, unit tests, API tests, build, and E2E |
| Deployment | None. No DNS, hosting, production database, or production change has been made |

The Stage 03 gate is waiting for owner review. Stage 04 has not started.

## Product statement

KUROHA is a multi-tenant platform where people and communities create, publish, govern, and discover independent encyclopedias. Each Wiki has its own identity, administrators, contributors, content, settings, visibility rules, and optional domain while participating in the KUROHA discovery network.

## Technology

| Layer | Choice |
|---|---|
| Web | Next.js 16.5.0, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5 |
| API | NestJS 11.2.12, Express 5, Zod contracts, Helmet |
| Database | PostgreSQL 18, `pg` 8.23.1, hand-written SQL migrations |
| Identity | `@node-rs/argon2` 2.2.2, opaque sessions, CSRF double-submit |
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
- `docs/adr/0003-identity-and-sessions.md` — provisional first-party identity and opaque sessions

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
# Edit apps/api/.env if your database URL or ports differ.
pnpm --filter @kuroha/api db:migrate
pnpm dev
```

Services:

- Web: <http://localhost:3000>
- API health: <http://localhost:3001/api/v1/health>
- Worker: logs a heartbeat every 30 seconds

Environment files are documented in `.env.example`. Local secrets belong in
`apps/api/.env` and `apps/web/.env.local`, both ignored by Git. Do not commit
secrets.

The portal uses typed sample data only in development/demo mode.
`NEXT_PUBLIC_DEMO_MODE` defaults to true outside production, and the UI displays
a visible demo banner. A production build without that flag renders “not
connected” alerts and empty states instead of sample content. Card counts are
derived from the sample records; there are no fabricated production metrics or
claims of live data.

Email delivery is not connected. In local development,
`AUTH_DEV_EXPOSE_TOKENS=true` makes verification and recovery links visible in
the UI. This must remain false outside local development. See
`docs/reports/STAGE_03_REPORT.md` for the full limitation.

## Quality gates

Run the same gates locally that CI runs:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:api
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Verified locally on 2026-12-04:

- `pnpm format:check` — clean.
- `pnpm lint` — clean.
- `pnpm typecheck` — all 7 workspace projects pass.
- `pnpm test` — 5 test files, 16 tests pass.
- `pnpm test:api` — 2 API test suites, 8 tests pass.
- `pnpm build` — Next.js production build succeeds; API and worker compile.
- `pnpm test:e2e` — 21 passed, 1 intentionally skipped (desktop run of the
  mobile-menu test). Axe reports no critical or serious violations on the home,
  discovery, search, category, login, and registration routes in desktop and
  mobile Chromium; no horizontal overflow at 360px on key routes.
- Production smoke — `/`, `/discover`, and `/search?q=anime` return 200 without
  sample records when demo mode is disabled.

The GitHub Actions workflow has not run remotely because this repository has
not been pushed. The local commands match the workflow steps.

## Security and accessibility baseline

Stages 01–03 include:

- Security headers on web responses, including a report-only Content Security
  Policy and production-only HSTS.
- No `dangerouslySetInnerHTML`, no inline theme script, and no secrets in the
  repository.
- A preview `noindex, nofollow` policy, a disallow-all `robots.txt`, and a
  sitemap for the portal routes.
- API Helmet headers, an explicit CORS origin, request validation, and request
  IDs.
- Argon2id password hashing, hashed session and recovery tokens, HttpOnly
  `SameSite=Lax` session cookies, CSRF double-submit, and Origin guards.
- Database-backed rate limits for registration, login, verification, recovery,
  and reset.
- Generic registration, login, and recovery responses to reduce account
  enumeration.
- Session listing, individual revocation, logout, and full revocation after a
  password reset.
- Authentication events that do not log raw emails, passwords, or tokens.
- Demo content gated behind an explicit mode; production builds show empty and
  unavailable states instead of sample records.
- Semantic landmarks, a skip link, visible focus styles, keyboard-operable
  menus, reduced-motion handling, and labelled form controls.
- Automated axe checks for WCAG 2.0/2.1/2.2 A and AA rules on key portal and
  auth routes. This is a baseline, not a complete manual accessibility audit.

Not implemented yet: tenant and Wiki authorization, MFA, passkeys, SSO,
production email delivery, account deletion/export, audit retention, production
secret management, and backups. These are mandatory before any multi-tenant
production surface.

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
- Identity: first-party email/password and opaque sessions, provisional pending D-09 (Stage 03; see ADR 0003)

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
- **Stage 03:** identity and account security — complete locally, awaiting owner review.
- **Stage 04:** tenant and domain foundation — not started.

Do not implement the whole platform in one pass. Do not deploy, migrate
production data, create DNS records, or spend money without explicit owner
approval.

## License

No license has been selected. Do not assume that the repository is available
for reuse or redistribution until the owner adds a license.
