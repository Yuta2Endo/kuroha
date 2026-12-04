# ADR 0006: Wiki workspace and constrained theme model

- **Status:** Accepted; implemented locally in Stage 05
- **Date:** 2026-12-04
- **Owners:** Project owner
- **Related:** `docs/02_INFORMATION_ARCHITECTURE.md`,
  `docs/04_MULTI_TENANCY_AND_DOMAINS.md`, `docs/05_DATA_MODEL.md`,
  `docs/09_UI_UX_SPECIFICATION.md`, `docs/adr/0005-tenant-model-and-host-resolution.md`

## Context

Stage 04 established the Wiki tenant, lifecycle, memberships, role matrix, and
host-derived tenant context. Stage 05 adds the first Wiki-facing workspace:
public identity, navigation, visibility-aware access, settings, and theming. The
product design allows a Wiki to look distinctive without allowing arbitrary CSS
or script, and requires multiple tenants to operate independently.

## Decision

1. **Wiki themes are a closed, schema-validated value object.**
   - Fields: `accent`, `colorMode`, `typography`, `layout`.
   - Accents: `crimson`, `indigo`, `teal`, `amber`.
   - Color modes: `dark`, `light`, `system`.
   - Typography: `editorial`, `compact`.
   - Layout: `standard`, `wide`.
   - `packages/contracts` owns the Zod schema and the fixed accent palette.
   - The API rejects unknown keys, invalid values, and accents that fail the
     contrast threshold against their light/dark background.
2. **Theme storage is one constrained row per Wiki.**
   - `wiki_themes(wiki_id primary key, theme_config jsonb, updated_at)`.
   - `wiki_config` is object-checked in PostgreSQL and parsed by Zod on read.
   - Missing rows resolve to documented defaults, so every Wiki has a theme.
   - Theme updates are audited as `wiki.theme_updated`.
3. **Theme access is tenant-scoped.**
   - `GET /api/v1/wikis/:wikiId/theme` requires `wiki:read`.
   - `PATCH /api/v1/wikis/:wikiId/theme` requires `wiki:update`.
   - A caller outside the Wiki receives 404, not a theme or role disclosure.
4. **Public Wiki identity has a separate read model.**
   - `GET /api/v1/public/wikis/:slug` is unauthenticated.
   - It returns only active, non-private Wikis. Private, draft, suspended, and
     unknown slugs return 404.
   - The response contains name, description, visibility, locale, and resolved
     theme; it does not expose members, audit, domains, or settings.
5. **The web workspace uses the canonical portal origin.**
   - `/w/[slug]` renders the public identity, navigation, theme, recent-activity
     empty state, and a visibility-aware contribution CTA.
   - `/w/[slug]/settings` is a client surface that resolves the current user's
     Wiki list, then loads and updates general settings and theme.
   - No article content, comments, media, or fabricated metrics are shown.
6. **Local subdomain routing is a development convenience only.**
   - `middleware.ts` rewrites `{slug}.localhost:3000/` to `/w/{slug}` when not in
     production, excluding reserved infrastructure hosts.
   - Only the root path is rewritten. Settings stay on the canonical origin so
     session cookies are not split across local subdomains.
   - Production subdomain/custom-domain routing remains deferred to the hosting
     and cookie-scope decisions.

## Consequences

### Positive

- Wiki identity and theme are real, persistent tenant data rather than fixture
  decoration.
- The fixed palette prevents arbitrary CSS injection and keeps contrast
  enforceable.
- Public and settings read paths are separate, so private settings cannot leak
  through the public route.
- Two Wiki tenants can render different themes concurrently without sharing
  state.
- The same web code serves canonical paths and local subdomains.

### Costs and limitations

- No logo/icon upload, cover image, navigation labels/order, or custom
  typography yet; those require media and a broader settings model.
- Theme changes are not cached; every public page reads the current row.
- Local subdomain routing uses `.localhost` only and is intentionally disabled in
  production.
- Settings depend on `GET /wikis` and therefore on the API being reachable.
- No RLS; isolation still relies on application authorization and tenant keys.
- No rate limiting specific to Wiki/theme mutations yet.
- `system` color mode currently defers to the wrapper's inherited mode rather
  than performing a separate client media-query resolution.

## Alternatives considered

- **Store raw CSS/theme JSON and inject it:** rejected; violates the no
  arbitrary CSS/JS rule and makes contrast and XSS review impractical.
- **One row per theme key/value:** rejected for the first version; a single
  validated object is simpler and atomic.
- **Public settings endpoint:** rejected; settings are authorization-scoped and
  must not be exposed anonymously.
- **Rewrite all subdomain paths:** deferred; it splits cookies and is unnecessary
  while settings live on the canonical origin.

## Follow-ups

1. Add logo/icon media and an optional cover once the media pipeline exists.
2. Add navigation label/order settings.
3. Decide production subdomain and custom-domain cookie/proxy behavior.
4. Add theme-specific cache invalidation when public pages are cached.
5. Add mutation rate limits and broader audit review UI.
6. Revisit `system` mode and reduced-motion integration in the workspace.
