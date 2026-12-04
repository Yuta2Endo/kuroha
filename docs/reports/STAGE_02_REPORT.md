# Stage 02 Report — Portal Experience

- **Date:** 2026-12-04
- **Stage:** 02
- **Status:** Complete locally; awaiting owner review at the stage gate
- **Stack:** Next.js web + NestJS API + worker (owner-selected shape B)
- **Repository:** `G:\Developing\kuroha`
- **Branch:** `stage-02-portal`
- **Remote:** `https://github.com/Yuta2Endo/kuroha` (not pushed)

## 1. Scope

Stage 02 turned the Stage 01 shell into a navigable portal experience using
typed fixture data, without connecting authentication, a database, tenancy, or
live content.

In scope, per `docs/14_ROADMAP.md`:

- Portal header, hero, and search shell.
- Featured Wiki, category, trending, recently updated, and community sections.
- Discovery, Wiki, category, search, community, help, about, create, and legal
  routes with populated, loading, empty, and unavailable states.
- Route metadata, canonical URLs, Open Graph and Twitter metadata.
- Fixture data only in clearly marked development/demo mode.
- Responsive and accessibility checks for the new surfaces.

Explicitly out of scope:

- Authentication, registration, sessions, MFA, or account recovery.
- PostgreSQL, Prisma, migrations, or any persistence.
- Tenant resolution, Wiki creation, domains, or custom-domain verification.
- Page editing, revisions, publishing, or a content API.
- Search indexing, live search, or search ranking.
- Media upload, storage, moderation, notifications, or audit events.
- Deployment, DNS changes, production configuration, or spending.

## 2. Delivered workstreams

### 2.1 Typed fixture and portal data boundary

- `apps/web/lib/demo-data.ts` defines typed sample Wikis, articles, categories,
  and community highlights. All sample content is explicitly labelled as sample
  content.
- `apps/web/lib/portal-data.ts` defines the portal-facing types and helpers:
  `getPortalData`, `getFeaturedWikis`, `getTrendingArticles`,
  `getRecentArticles`, `getWikiBySlug`, `getCategoryBySlug`,
  `getArticlesForWiki`, `getWikisForCategory`, `getArticlesForCategory`,
  `searchPortal`, `paginate`, and `parsePage`.
- Counts shown in cards are derived from the fixtures rather than hard-coded
  production metrics.
- `emptyPortalData` is the production default when demo mode is disabled.
- Search is a case-insensitive local scan over the fixtures and is available
  only in demo mode.

### 2.2 Portal routes

| Route | Delivered state |
|---|---|
| `/` | Hero, featured Wikis, categories, trending, recently updated, community highlights, create CTA |
| `/discover` | Paginated update feed with trending, featured, and category sidebar |
| `/wikis` | Wiki grid and category filter |
| `/wikis/[slug]` | Wiki preview with article list, sample statistics, and tenant-host explanation |
| `/categories` | Category grid |
| `/category/[slug]` | Category detail with Wiki and article lists |
| `/community` | Community principles and sample highlights |
| `/search` | Query form, grouped sample results, empty-query guidance, no-results state |
| `/create` | Intended Wiki-creation flow, clearly marked unavailable |
| `/about` | Product principles and preview status |
| `/help` | Available-now guidance and FAQ |
| `/login` | Sign-in placeholder with planned security properties; no form |
| `/register` | Registration placeholder; no form |
| `/forgot-password` | Recovery placeholder; no form |
| `/legal/privacy` | Placeholder notice, not a legal document |
| `/legal/terms` | Placeholder notice, not a legal document |

Each dynamic portal section has a designed empty state. Route-level
`loading.tsx` files provide skeleton states for discovery, Wikis, categories,
community, and search. The existing error boundary, not-found page, and root
loading state remain in place.

### 2.3 Components

- `wiki-card.tsx` — Wiki summary card with category, language, derived article
  count, and update date.
- `article-row.tsx` — article summary row with Wiki, category, and date.
- `category-pill.tsx` — compact category link with a visually hidden “sample
  entries” suffix for the accessible name.
- `category-card.tsx` — category card with derived Wiki and article counts.
- `pagination.tsx` — accessible Previous/Next pagination with range summary and
  disabled states.
- `portal-loading.tsx` — shared skeleton loading surface with an accessible
  busy state.
- `search-form.tsx` — default-value support while keeping the GET `/search?q=`
  contract, compact mode, and an accessible label.
- `site-header.tsx` and `mobile-menu.tsx` — added Sign in entry points.
- `placeholder-page.tsx` — generic preview-shell wording instead of Stage 01
  wording.

### 2.4 Metadata and crawler policy

- `apps/web/lib/metadata.ts` provides canonical URLs, Open Graph metadata,
  Twitter summary metadata, and a default `noindex, nofollow` policy for the
  preview.
- `apps/web/app/sitemap.ts` lists the portal routes.
- `apps/web/app/robots.ts` disallows crawling and points to the sitemap. This is
  a preview policy, not the final public SEO policy.
- Dynamic Wiki, category, and search routes generate route-specific titles and
  canonical URLs.

### 2.5 Tests

- `apps/web/lib/portal-data.test.ts` covers demo labelling, search across
  entity types, unmatched queries, deterministic trending and recent ordering,
  pagination, clamping, and safe page parsing.
- `apps/web/e2e/portal.spec.ts` covers the portal home, theme persistence,
  search submission and sample results, discovery pagination, category and Wiki
  previews, route metadata, 360px overflow, axe checks on key routes, and the
  mobile menu.
- The CI workflow now runs the API integration tests through `pnpm test:api` in
  addition to the Vitest suite.

## 3. Data-mode policy

`isDemoMode` is true when either:

- `NEXT_PUBLIC_DEMO_MODE=true`, or
- `NODE_ENV` is not `production`.

In demo mode:

- A visible “Preview build” banner is shown.
- Sample Wikis, articles, categories, and highlights are rendered.
- Counts are derived from the sample records.
- Search runs only over sample content and says so.

In a production build without `NEXT_PUBLIC_DEMO_MODE=true`:

- `getPortalData()` returns empty data.
- Pages show “not connected” alerts and empty states.
- No sample Wiki, article, category, or highlight is rendered.
- No production metric is fabricated.

A production `next start` smoke check returned HTTP 200 for `/`, `/discover`, and
`/search?q=anime`; the home page contained the disconnected-state alert and no
sample Wiki names, and discover/search contained no sample records.

## 4. Architecture

The Stage 01 process boundaries are unchanged:

```text
apps/web (Next.js, presentation only)
  └── packages/ui, packages/config
apps/api (NestJS, health endpoint only)
  └── packages/contracts
apps/worker (background heartbeat only)
  └── packages/contracts
```

- The web application does not call the API yet and has no privileged data
  access.
- No database, cache, queue, search engine, object storage, identity provider,
  or external service was added.
- No dependency was added or upgraded in Stage 02.

## 5. Files changed

### Data and metadata

`apps/web/lib/demo-data.ts`, `apps/web/lib/portal-data.ts`,
`apps/web/lib/portal-data.test.ts`, `apps/web/lib/metadata.ts`.

### Pages

`apps/web/app/page.tsx`, `apps/web/app/layout.tsx`, and routes under
`apps/web/app/` for discovery, Wikis, Wiki detail, categories, category detail,
community, search, create, about, help, login, register, forgot-password, and
legal pages. New route loading files were added for discovery, Wikis,
categories, community, and search.

### Components

`article-row.tsx`, `category-card.tsx`, `category-pill.tsx`, `mobile-menu.tsx`,
`pagination.tsx`, `placeholder-page.tsx`, `portal-loading.tsx`, `search-form.tsx`,
`site-header.tsx`, and `wiki-card.tsx`.

### Tooling and documentation

`apps/web/app/sitemap.ts`, `apps/web/app/robots.ts`, `.prettierignore`,
`package.json`, `.github/workflows/ci.yml`, `README.md`, and this report.

## 6. Verification

All commands were run locally on Windows with Node.js 26.13.0 and pnpm 12.16.1.

| Command | Result |
|---|---|
| `pnpm format:check` | Passed |
| `pnpm lint` | Passed |
| `pnpm typecheck` | Passed for all 7 workspace projects |
| `pnpm test` | 5 files, 16 tests passed |
| `pnpm test:api` | 1 suite, 2 integration tests passed |
| `pnpm build` | Passed; 18 routes generated; `/robots.txt` and `/sitemap.xml` static, application routes dynamic |
| `pnpm test:e2e` | 15 passed, 1 intentionally skipped (desktop run of the mobile-menu test), 11.6s |
| Production smoke (`next start`) | `/`, `/discover`, and `/search?q=anime` returned 200; no sample records rendered without demo mode |

The GitHub Actions workflow has not run remotely because the repository has not
been pushed. The local commands match the workflow steps.

## 7. Accessibility

Implemented and checked:

- Axe checks for WCAG 2.0/2.1/2.2 A and AA rules on `/`, `/discover`,
  `/search?q=anime`, and `/category/animation`, filtering to critical and
  serious violations. No critical or serious violations were reported in
  desktop or mobile Chromium.
- No horizontal overflow at 360px on `/`, `/discover`, and
  `/category/animation`.
- Semantic landmarks, one level-one heading per page, ordered headings, skip
  link, visible focus, labelled search, keyboard-operable mobile menu, Escape
  close, and focus restoration.
- Pagination uses navigation landmarks, link semantics, and a readable range
  summary.
- Empty, loading, unavailable, and not-found states are textual as well as
  visual.

Not yet done:

- Manual screen-reader testing.
- Manual keyboard walkthrough of every route.
- Full WCAG 2.2 AA audit of future data-driven states.
- Firefox and WebKit coverage.

## 8. Security and privacy

- No authentication, session, authorization, tenant, or user data exists yet.
- No database, API call, media, or search backend is connected.
- No `dangerouslySetInnerHTML`, inline theme script, or third-party script was
  added.
- The only cookie is the first-party `kuroha-theme` preference.
- The preview is `noindex, nofollow`; `robots.txt` disallows crawling.
- No secret patterns were found in the repository; only `.env.example` is
  present and contains no credentials.
- Existing web security headers, API Helmet headers, request validation, and
  report-only CSP remain unchanged.

These controls are not a substitute for the identity, tenancy, and audit work
required before storing user or Wiki data.

## 9. Limitations and deviations

1. **No live data or search.** Portal content is fixture data in demo mode and
   empty in production.
2. **Wiki detail is a portal preview.** It explains that a real Wiki is served
   from its tenant host; tenant routing is not implemented.
3. **Sample statistics are derived from sample records.** They are clearly
   labelled and never presented as production metrics.
4. **All application routes are dynamic.** The root layout reads the theme
   cookie, so Next.js renders them on demand. Static optimization can be
   revisited later.
5. **Metadata policy is preview-only.** `noindex`/`nofollow` and the disallow
   rule must be replaced when the public portal is ready.
6. **CSP remains report-only.** Enforcement waits for the production surface and
   reporting endpoint.
7. **Only Chromium is tested.** Firefox and WebKit are not enabled.
8. **CI has not run on GitHub.** Nothing has been pushed.
9. **No license.** Licensing remains an owner decision.
10. **No manual accessibility audit.** Automated axe coverage is a baseline, not
    a complete WCAG 2.2 AA certification.

## 10. Stage 02 gate checklist

| Gate item from `docs/14_ROADMAP.md` | Status |
|---|---|
| Header, hero, and search shell | Met |
| Featured Wiki and category sections | Met with clearly labelled fixtures |
| Recent and trending sections | Met with deterministic fixture ordering |
| SEO metadata | Met for portal routes, with preview `noindex` policy |
| Loading, empty, error, and unavailable states | Met for the new portal routes |
| Fixture data only in clearly marked development/demo mode | Met; production build renders empty states |
| Portal responsive | Met; 360px overflow checks pass on key routes |
| No fabricated production metrics | Met; counts derive from fixtures and are labelled sample data |
| Lint / typecheck / test / build baseline | Met locally |
| CI green | Workflow defined; local equivalent passes; not executed remotely |

Stage 02 does not claim that the portal is connected to real content or that it
is ready for public indexing. It is a preview experience over typed fixtures.

## 11. Owner decisions and follow-ups

Before Stage 03:

- Approve or reject the Stage 02 gate.
- Confirm that the demo-mode and production-empty behavior is acceptable.
- Confirm the preview `noindex`/robots policy.
- Confirm that no push is wanted yet, and that no license is added yet.
- Optionally replace the placeholder local Git identity
  `KUROHA <kuroha@localhost>` with the owner identity.

Stage 03 will require owner decisions that are still open, including the
identity provider, session model, password policy, MFA scope, and account
recovery flow. These are recorded in `docs/DECISIONS_AND_OPEN_QUESTIONS.md`.

## 12. Exact next step

1. Owner reviews this report, `README.md`, and the portal in demo mode.
2. If approved, Stage 03 may begin only with explicit confirmation and a defined
   identity-provider decision.
3. Do not push, deploy, add DNS records, run migrations, or connect production
   data without separate approval.

## 13. Attestation

No dependency was added or upgraded. No source code outside this repository was
changed. No database migration was run. No production system, DNS record,
deployment, or cloud resource was changed. Nothing was pushed to the remote.
Stage 03 was not started.
