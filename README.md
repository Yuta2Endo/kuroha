# KUROHA — Enterprise Documentation

**Product:** KUROHA Independent Wiki Network  
**Domain:** `kuroha.org`  
**Edition:** Enterprise  
**Version:** 1.0  
**Status:** Stage 02 portal experience complete locally; awaiting owner review. Not deployed.

## Current implementation status

Stage 01 established the application boundaries, design system, responsive
shell, and quality gates. Stage 02 added the portal experience over typed
fixtures: discovery, Wiki previews, categories, search, community, informational
pages, route metadata, and complete loading/empty/unavailable states.

Neither stage implements authentication, persistence, multi-tenancy, content
editing, live search, media, moderation, custom domains, or production
deployment.

| Area | Current state |
|---|---|
| Web | Next.js 16 App Router portal with home, discovery, Wiki previews, categories, community, search, create, about, help, legal, and account placeholders |
| API | NestJS 11 service with `GET /api/v1/health`, Helmet, CORS allowlist, validation pipe, and shutdown hooks |
| Worker | Node.js process with a typed heartbeat and graceful shutdown |
| Design system | KUROHA NOIR dark/light tokens, Exo 2 + Inter, Lucide icons, accessible primitives |
| Content | Typed sample data only in development/demo mode; production builds render empty states and no sample records |
| Tests | Vitest unit tests, API integration tests, and Playwright/axe browser checks |
| CI | GitHub Actions workflow for format, lint, typecheck, unit tests, API tests, build, and E2E |
| Deployment | None. No DNS, hosting, database, or production change has been made |

The Stage 02 gate is waiting for owner review. Stage 03 has not started.

## Product statement

KUROHA is a multi-tenant platform where people and communities create, publish, govern, and discover independent encyclopedias. Each Wiki has its own identity, administrators, contributors, content, settings, visibility rules, and optional domain while participating in the KUROHA discovery network.

## Technology

| Layer | Choice |
|---|---|
| Web | Next.js 16.5.0, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5 |
| API | NestJS 11.2.12, Express 5, Zod contracts, Helmet |
| Worker | Node.js 26, TypeScript, tsx |
| Shared | pnpm 12.16.1 workspace, `@kuroha/ui`, `@kuroha/config`, `@kuroha/contracts` |
| Tests | Vitest 5, Testing Library, Jest + Supertest for the API, Playwright 1.65 + axe-core |
| CI | GitHub Actions on Node 26.13.0 |

NestJS is intentionally pinned to 11.x at this stage. NestJS 12 is ESM-only and
did not work with the CommonJS/`ts-jest` API setup; the reason and revisit
conditions are recorded in `docs/adr/0001-stack.md`.

## Repository layout

```text
apps/
  web/        Next.js portal shell
  api/        NestJS HTTP API
  worker/     background worker
packages/
  config/     brand and navigation constants
  contracts/  Zod schemas and shared types
  ui/         design tokens and React primitives
docs/         product, architecture, ADRs, and stage reports
.github/      CI workflow
```

Architecture decisions are recorded in:

- `docs/adr/0001-stack.md` — web, API, and worker as separate processes
- `docs/adr/0002-repository-shape.md` — pnpm workspace layout and dependency rules

## Local development

Prerequisites:

- Node.js **26.13.0** (see `.nvmrc`)
- pnpm **12.16.1** (declared through `packageManager`)

Install and run:

```bash
pnpm install
pnpm dev
```

Services:

- Web: <http://localhost:3000>
- API health: <http://localhost:3001/api/v1/health>
- Worker: logs a heartbeat every 30 seconds

Optional environment overrides are documented in `.env.example`. Copy it to
`.env.local` only when you need to change a default. Do not commit secrets.

The portal uses typed sample data only in development/demo mode.
`NEXT_PUBLIC_DEMO_MODE` defaults to true outside production, and the UI displays
a visible demo banner. A production build without that flag renders “not
connected” alerts and empty states instead of sample content. Card counts are
derived from the sample records; there are no fabricated production metrics or
claims of live data.

## Quality gates

Run the same gates locally that CI runs:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Verified locally on 2026-12-04:

- `pnpm format:check` — clean.
- `pnpm lint` — clean.
- `pnpm typecheck` — all 7 workspace projects pass.
- `pnpm test` — 5 test files, 16 tests pass.
- `pnpm test:api` — 2 API integration tests pass.
- `pnpm build` — Next.js production build succeeds; 18 routes generated; API
  and worker compile.
- `pnpm test:e2e` — 15 passed, 1 intentionally skipped (desktop run of the
  mobile-menu test). Axe reports no critical or serious violations on the home,
  discovery, search, and category routes in desktop and mobile Chromium; no
  horizontal overflow at 360px on key routes.
- Production smoke — `/`, `/discover`, and `/search?q=anime` return 200 without
  sample records when demo mode is disabled.

The GitHub Actions workflow has not run remotely because this repository has
not been pushed. The local commands match the workflow steps.

## Security and accessibility baseline

Stages 01–02 include:

- Security headers on web responses, including a report-only Content Security
  Policy and production-only HSTS.
- No `dangerouslySetInnerHTML`, no inline theme script, and no secrets in the
  repository.
- A preview `noindex, nofollow` policy, a disallow-all `robots.txt`, and a
  sitemap for the portal routes.
- API Helmet headers, an explicit CORS origin, request validation, and no
  privileged database access.
- Demo content gated behind an explicit mode; production builds show empty and
  unavailable states instead of sample records.
- Semantic landmarks, a skip link, visible focus styles, keyboard-operable
  menus, reduced-motion handling, and labelled form controls.
- Automated axe checks for WCAG 2.0/2.1/2.2 A and AA rules on the home,
  discovery, search, and category routes. This is a baseline, not a complete
  manual accessibility audit.

Authentication, authorization, tenant isolation, audit logging, rate limiting,
and data protection are **not implemented yet**. They are mandatory before any
feature that stores or exposes user or Wiki data.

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
| `docs/reports/` | Stage audit and implementation reports, including `STAGE_02_REPORT.md` |
| `docs/adr/` | Architecture decision records |

## Important implementation rule

This documentation describes the target product. It does **not** prove that any feature, deployment, DNS record, integration, or production control already exists. OpenCode must inspect the repository and report actual state before changing anything.

## Stage gates

- **Stage 00:** repository and architecture audit — complete.
- **Stage 01:** foundation, design system, and portal shell — complete locally.
- **Stage 02:** portal experience — complete locally, awaiting owner review.
- **Stage 03:** identity and access — not started.

Do not implement the whole platform in one pass. Do not deploy, migrate
production data, create DNS records, or spend money without explicit owner
approval.

## License

No license has been selected. Do not assume that the repository is available
for reuse or redistribution until the owner adds a license.
