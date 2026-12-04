# Stage 01 Report — Foundation, Design System, and Portal Shell

- **Date:** 2026-12-04
- **Stage:** 01
- **Status:** Complete locally; awaiting owner review at the stage gate
- **Stack:** Next.js web + NestJS API + worker (owner-selected shape B)
- **Repository:** `G:\Developing\kuroha`
- **Remote:** `https://github.com/Yuta2Endo/kuroha` (not pushed)

## 1. Scope

Stage 01 established application boundaries and tooling, implemented the
KUROHA NOIR design tokens and accessible base components, and built a
responsive portal shell.

In scope:

- pnpm workspace and TypeScript project configuration.
- Next.js 16 web application with the portal shell.
- NestJS 11 API with a health endpoint and baseline HTTP hardening.
- Node.js worker with a typed heartbeat and graceful shutdown.
- Shared brand configuration, Zod contracts, and UI primitives.
- Unit, integration, and browser tests.
- GitHub Actions quality workflow.
- Architecture decision records and this report.

Explicitly out of scope, per `docs/14_ROADMAP.md`:

- Authentication, sessions, MFA, or account recovery.
- PostgreSQL, Prisma, migrations, or any persistence.
- Tenant resolution, Wiki creation, domains, or custom-domain verification.
- Page content, revisions, editor, or publishing workflow.
- Search indexing or search results.
- Media upload or storage.
- Moderation, notifications, or audit events.
- Deployment, DNS changes, production configuration, or spending.

## 2. Delivered workstreams

### 2.1 Repository and governance

- pnpm workspace with `apps/*` and `packages/*`.
- Exact dependency pins, strict peer dependencies, engine enforcement, and a
  committed `pnpm-lock.yaml`.
- Editor, line-ending, ignore, Prettier, ESLint, and TypeScript configuration.
- GitHub Actions CI workflow for formatting, lint, typecheck, unit tests,
  build, and Playwright E2E.
- ADR 0001 (process boundaries) and ADR 0002 (repository shape).

### 2.2 Design system

- KUROHA NOIR dark and light tokens in `packages/ui/src/styles.css`.
- Accessible additions where the source specification did not define values:
  `--accent-text`, `--border-strong`, `--focus`, `--on-accent`, and light-theme
  success/warning/danger values.
- Exo 2 for headings and brand/UI labels; Inter for body and dense UI.
- Tailwind CSS 4 CSS-first `@theme inline` mappings.
- Base components: Button, Input, Textarea, Badge, Card, Alert, Skeleton,
  Container, SectionHeading, EmptyState, VisuallyHidden, and SkipLink.
- Visible focus styles, disabled/loading states, error associations, and
  reduced-motion handling.

### 2.3 Portal shell

- Responsive header with text wordmark, primary navigation, search entry point,
  theme toggle, and mobile menu.
- Hero with the approved tagline, value proposition, search form, and
  Explore/Create actions.
- Featured Wikis, category explorer, trending articles, recently updated
  articles, community highlights, and Create-a-Wiki call to action.
- Footer with product, help, and legal navigation.
- Theme persistence through a first-party cookie; no inline script and no
  flash-of-wrong-theme script.
- Placeholder routes for `/discover`, `/wikis`, `/categories`, `/community`,
  `/create`, `/about`, `/help`, `/legal/privacy`, `/legal/terms`, `/login`, and
  `/search`.
- Error, not-found, and loading states.
- Clearly labelled sample data and a visible demo banner.

### 2.4 API and worker

- NestJS API with global prefix `/api/v1`.
- `GET /api/v1/health` returning a contract-validated response.
- Helmet, explicit CORS origin, global validation pipe, and shutdown hooks.
- Worker heartbeat with ISO timestamp and SIGINT/SIGTERM shutdown.

## 3. Architecture

```text
apps/web (Next.js)
  └── packages/ui, packages/config
apps/api (NestJS)
  └── packages/contracts
apps/worker (Node.js)
  └── packages/contracts
```

- `apps/web` is presentation-only in Stage 01 and has no privileged data
  access.
- `apps/api` is the future system of record and the only privileged writer.
- `apps/worker` owns future background work and has no public HTTP listener.
- There is one repository, one lockfile, one release train, and no independent
  service database.
- No microservices, message broker, Redis, OpenSearch, or S3 dependency was
  introduced.

See `docs/adr/0001-stack.md` and `docs/adr/0002-repository-shape.md`.

## 4. Files created or changed

### Root

`.editorconfig`, `.gitattributes`, `.gitignore`, `.npmrc`, `.nvmrc`,
`.prettierignore`, `.prettierrc.json`, `.env.example`, `package.json`,
`pnpm-workspace.yaml`, `pnpm-lock.yaml`, `tsconfig.base.json`,
`eslint.config.mjs`, `vitest.config.ts`, `vitest.setup.ts`,
`playwright.config.ts`, `README.md`.

### Web

`apps/web/package.json`, `tsconfig.json`, `next.config.ts`,
`postcss.config.mjs`, `next-env.d.ts`, `app/layout.tsx`, `app/page.tsx`,
`app/globals.css`, route pages under `app/`, `app/error.tsx`,
`app/not-found.tsx`, `app/loading.tsx`, components under `components/`,
`lib/demo-data.ts`, `lib/env.ts`, and `e2e/portal.spec.ts`.

`apps/web/AGENTS.md` is generated by the Next.js 16 development server and is
kept in the tree as the generator intends.

### API

`apps/api/package.json`, `tsconfig.json`, `tsconfig.build.json`,
`tsconfig.spec.json`, `jest.config.cjs`, `src/main.ts`, `src/app.module.ts`,
`src/app.setup.ts`, `src/env.ts`, `src/health/health.controller.ts`, and
`test/health.e2e-spec.ts`.

### Worker

`apps/worker/package.json`, `tsconfig.json`, `tsconfig.build.json`,
`src/main.ts`, `src/heartbeat.ts`, and `src/heartbeat.test.ts`.

### Packages

`packages/config`, `packages/contracts`, and `packages/ui` with package
manifests, TypeScript configuration, source, styles, and tests.

### Documentation and CI

`.github/workflows/ci.yml`, `docs/adr/0001-stack.md`,
`docs/adr/0002-repository-shape.md`, and this report.

## 5. Verification

All commands were run locally on Windows with Node.js 26.13.0 and pnpm 12.16.1.

| Command | Result |
|---|---|
| `pnpm install` | Passed after approving the required `@parcel/watcher` and `esbuild` build scripts; lockfile generated |
| `pnpm format:check` | Passed |
| `pnpm lint` | Passed |
| `pnpm typecheck` | Passed for all 7 workspace projects |
| `pnpm test` | 4 files, 10 tests passed |
| `pnpm --filter @kuroha/api test` | 2 tests passed |
| `pnpm build` | Next.js production build passed; 14 pages generated; API and worker compiled |
| `pnpm test:e2e` | 9 passed, 1 intentionally skipped |

### E2E detail

The first E2E run found one serious axe violation on mobile: category links had
an `aria-label` that did not include the visible text. The label was removed
and the visible content now supplies the accessible name, with a visually
hidden “sample entries” suffix. The second run passed:

- Theme toggle changes dark to light and persists after reload.
- Hero search submits to `/search?q=knowledge` and shows the “not enabled”
  state.
- No horizontal overflow at 360px.
- No critical or serious axe violations on the home page in desktop and mobile
  Chromium.
- Mobile menu opens, traps the initial focus path, and closes on Escape.

The desktop run of the mobile-menu test is skipped by design.

## 6. Accessibility

Implemented:

- Semantic header, navigation, main, and footer landmarks.
- One level-one heading per page and ordered section headings.
- Skip link to `#main-content`.
- Keyboard-operable mobile menu with `aria-expanded`, `aria-controls`, Escape
  close, outside-pointer close, and focus restoration.
- Labelled form controls; error messages associated through
  `aria-describedby`; invalid state through `aria-invalid`.
- Visible `:focus-visible` outlines.
- Loading buttons expose `aria-busy` and are disabled.
- Reduced-motion media query.
- Colour is not the sole indicator for status alerts.
- Automated axe checks for WCAG 2.0/2.1/2.2 A and AA rules.

Not yet done:

- Manual screen-reader testing.
- Manual keyboard walkthrough of every route.
- Full WCAG 2.2 AA audit of future data-driven states.
- Firefox and WebKit browser coverage.

## 7. Security

Implemented:

- Web security headers: `X-Content-Type-Options`, `Referrer-Policy`,
  `X-Frame-Options`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and a
  report-only Content Security Policy.
- HSTS only in production.
- No `dangerouslySetInnerHTML` and no inline theme script.
- API Helmet headers, explicit CORS origin, request validation with
  `whitelist` and `forbidNonWhitelisted`, and no database access.
- No secrets, tokens, or credentials in the repository.
- Environment values validated with Zod at API and worker startup.
- Demo content is labelled; no fake production metrics.

Not yet implemented, and mandatory before user or Wiki data is stored:

- Authentication, sessions, MFA, password recovery, and rate limiting.
- Authorization and role checks.
- Tenant resolution from a verified host and tenant-scoped data access.
- Cross-tenant negative tests.
- Audit logging and security event monitoring.
- Backups, restore testing, and production incident runbooks.

## 8. Deviations and limitations

1. **NestJS 11 instead of 12.** NestJS 12 is ESM-only and failed with the
   CommonJS/`ts-jest` setup. NestJS 11.2.12 is the current stable CJS line.
   Recorded in ADR 0001.
2. **All web routes are dynamic.** The root layout reads the theme cookie, so
   Next.js renders routes dynamically. Static optimization can be revisited
   when theme handling is redesigned.
3. **API is not consumed by the web app yet.** The health endpoint exists for
   the boundary and integration test; portal data is local sample data.
4. **CSP is report-only.** There is no reporting endpoint yet; enforcement is
   deferred until the production surface is designed.
5. **Fonts are fetched at build time.** `next/font/google` requires network
   access during build. Self-hosted font files can be added later if builds
   must be fully offline.
6. **Only Chromium is tested.** Firefox and WebKit projects are not enabled.
7. **CI has not run on GitHub.** Nothing has been pushed. The local commands
   match the workflow steps.
8. **No dependency audit in CI yet.** The Stage 00 dependency audit remains the
   reference; an automated audit policy should be added with the security
   stage.
9. **No license.** Licensing is an owner decision.

## 9. Stage 01 gate checklist

| Gate item from `docs/14_ROADMAP.md` | Status |
|---|---|
| Visual tokens | Met: KUROHA NOIR dark/light tokens in the shared UI package |
| Accessible primitives | Met: base components with labels, focus, errors, loading, and reduced motion |
| Responsive shell | Met: desktop and mobile navigation, responsive grids, 360px overflow test |
| Lint / typecheck / test / build baseline | Met locally |
| CI green | Workflow defined and locally equivalent commands pass; not yet executed on GitHub because the repository has not been pushed |

Stage 01 does not claim that the product is usable for real content. It is a
foundation and portal shell.

## 10. Owner decisions and follow-ups

Before Stage 02:

- Approve or reject the Stage 01 gate.
- Confirm the local commit and branch strategy; no push will occur without a
  separate approval.
- Confirm the NestJS 11 pin and the revisit condition.
- Confirm that sample data and the demo banner are acceptable for Stage 02.
- Confirm that no license is added yet.
- Optionally replace the placeholder local Git identity
  `KUROHA <kuroha@localhost>` with the owner's identity.

Recommended Stage 02 focus:

- Portal experience on top of the existing shell, still using typed fixtures
  or a read-only API boundary.
- No authentication, database, or tenant data until the identity and tenancy
  stages.
- Manual accessibility review and additional browser coverage before the Stage
  02 gate.

## 11. Exact next step

1. Owner reviews this report, `README.md`, and the two ADRs.
2. If approved, initialize Git locally on `main`, commit the Stage 00 documents
   and reports as a baseline, create `stage-01-foundation`, and commit Stage 01.
3. Do not push, deploy, add DNS records, run migrations, or start Stage 02
   without explicit approval.

## 12. Attestation

No dependency was installed beyond the Stage 01 workspace dependencies. No
source code outside this repository was changed. No database migration was
run. No production system, DNS record, deployment, or cloud resource was
changed. Nothing was pushed to the remote. Stage 02 was not started.
