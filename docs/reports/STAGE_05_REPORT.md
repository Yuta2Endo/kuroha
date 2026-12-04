# Stage 05 Report — Wiki Workspace and Theming

- **Date:** 2026-12-04
- **Stage:** 05
- **Status:** Complete locally; awaiting owner review at the stage gate
- **Stack:** Next.js web + NestJS API + worker
- **Branch:** `stage-05-workspace-theming`
- **Remote:** `https://github.com/Yuta2Endo/kuroha` (not pushed)

## 1. Scope

Stage 05 adds the first Wiki-facing workspace:

- Public Wiki identity at `/w/[slug]`.
- Visibility-aware access to public and unlisted Wikis.
- A constrained, validated theme model and persistent theme storage.
- Owner/administrator general settings and theme settings at `/w/[slug]/settings`.
- Local `{slug}.localhost` routing for development.
- Cross-tenant theme isolation and public/private access tests.
- ADR 0006 and updated operator documentation.

Out of scope:

- Article content, revisions, editor, discussions, media, search, moderation.
- Logo/icon upload, cover images, navigation label editing, or arbitrary CSS.
- Production subdomain routing, custom-domain TLS automation, DNS changes.
- PostgreSQL RLS, MFA, invitations, deletion/retention, or deployment.

## 2. Data model

`apps/api/db/migrations/005_wiki_themes.sql` creates:

| Column | Type | Notes |
|---|---|---|
| `wiki_id` | uuid | Primary key, FK to `wikis` with cascade |
| `theme_config` | jsonb | Object-checked; validated by Zod on read/write |
| `updated_at` | timestamptz | Maintained by the existing trigger |

Default theme:

```json
{
  "accent": "crimson",
  "colorMode": "dark",
  "typography": "editorial",
  "layout": "standard"
}
```

Allowed accents are `crimson`, `indigo`, `teal`, and `amber`. Each accent has
light and dark values in `packages/contracts`; the API checks contrast against
the corresponding background before persisting.

Missing theme rows resolve to defaults, so a Wiki always has a valid theme.

## 3. API

| Method | Route | Access | Behaviour |
|---|---|---|---|
| `GET` | `/api/v1/wikis/:wikiId/theme` | `wiki:read` | Returns theme or defaults |
| `PATCH` | `/api/v1/wikis/:wikiId/theme` | `wiki:update` | Validates, stores, audits |
| `GET` | `/api/v1/public/wikis/:slug` | Public | Active non-private identity + theme |

Theme updates write `wiki.theme_updated` to the append-only audit log. A caller
outside the tenant receives 404, consistent with the Stage 04 policy of not
disclosing tenant existence.

The public endpoint returns 404 for private, draft, suspended, archived, and
unknown Wikis. Unlisted Wikis remain directly addressable but are not added to
discovery.

## 4. Web workspace

### Public Wiki home

`/w/[slug]` renders:

- Identity bar with initial mark, name, description, active status, visibility.
- Wiki navigation (Overview, Settings).
- About card with locale and visibility.
- Recent-changes empty state that explicitly says content is not connected.
- Sidebar with slug, accent, color mode, and a sign-in contribution CTA.
- Theme wrapper with CSS variables derived from the fixed accent palette.

The page uses loading/not-found behavior through Next.js and a visible
content-not-connected state. Private and suspended Wikis render `not found`.

### Settings

`/w/[slug]/settings` is a client surface that:

1. Loads the current user's Wiki list with `GET /api/v1/wikis`.
2. Finds the Wiki by slug; non-members see a permission-safe unavailable state.
3. Loads the current theme with `GET /api/v1/wikis/:id/theme`.
4. Saves name, description, visibility, and locale.
5. Saves accent, color mode, typography, and layout.
6. Shows success/error alerts and accessible loading skeletons.

The theme form includes only fixed choices. It does not accept free-form color
values or CSS.

### Local subdomain routing

`apps/web/middleware.ts` rewrites `{slug}.localhost:3000/` to `/w/{slug}` in
non-production only. Reserved infrastructure hosts are excluded. Only the root
path is rewritten; settings remain on the canonical origin to avoid splitting
session cookies across local subdomains. Production host routing is unchanged.

## 5. Tests

### API

`apps/api/test/tenancy.e2e-spec.ts` now covers:

- Cross-tenant theme read and update returning 404.
- Default theme resolution.
- Theme update persistence and audit.
- Invalid accent rejection.
- Public route hiding draft, private, and suspended Wikis.
- Public route exposing an active public Wiki with its theme.
- Existing cross-tenant, role, host-resolution, domain, and audit tests.

### Browser

`apps/web/e2e/workspace.spec.ts` covers:

- Register, verify, sign in.
- Create two Wikis, activate them, set different themes.
- Render two independent Wiki identities and accent values.
- Persist a theme change through the settings UI.
- Verify the other Wiki keeps its own theme.
- Local subdomain rewrite to the Wiki home.
- Private Wiki returns the not-found page.
- Axe checks on the public Wiki home.

`apps/web/e2e/helpers.ts` centralizes the auth helpers; `auth.spec.ts` was
refactored to use it without changing behavior.

## 6. Verification

| Gate | Result |
|---|---|
| `pnpm format:check` | Clean |
| `pnpm lint` | Clean (harmless Next Pages-directory warning) |
| `pnpm typecheck` | All 7 workspace projects pass |
| `pnpm test` | 5 files, 16 tests pass |
| `pnpm test:api` | 2 suites, 9 tests pass |
| `pnpm build` | Next.js production build, 27 routes; API and worker compile |
| `pnpm test:e2e` | 25 passed, 1 intentionally skipped |

The E2E suite runs against the test database with Better Auth, the API, and the
Next.js dev server. The test database is reset before the run. No stale servers
were used.

## 7. Limitations and follow-ups

1. No PostgreSQL RLS; isolation relies on authorization and explicit tenant keys.
2. No logo/icon/cover media; no navigation label/order editing.
3. No article content, discussions, recent changes, or search in the workspace.
4. No production subdomain or custom-domain routing; local `.localhost` only.
5. No theme cache or invalidation yet.
6. No rate limit specific to Wiki/theme mutations.
7. `system` color mode inherits the surrounding mode rather than resolving the
   OS preference separately.
8. No invitations, deletion/retention flow, slug redirects, MFA, or live
   email/OIDC verification in this stage.
9. Settings depend on the API and the current Better Auth session.

## 8. Gate checklist

- [x] Public Wiki identity renders from tenant data.
- [x] Theme values are constrained and validated.
- [x] Theme changes persist and are audited.
- [x] Two Wiki tenants render independently with different themes.
- [x] Private and non-public Wikis are not exposed through the public route.
- [x] Cross-tenant theme access returns 404.
- [x] Local subdomain routing works in non-production.
- [x] Existing identity, portal, tenancy, domain, and audit tests still pass.
- [x] Documentation and ADR 0006 are updated.

## 9. Next step

Stage 06 — content engine — is not started. It should begin only after owner
review of this report. No push, deployment, DNS change, production migration, or
spending occurred in Stage 05.
