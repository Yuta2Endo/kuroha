# Stage 11 RLS, Stage D

- Date: 2026-12-04
- Scope: public read context, platform/support scoping, audit-chain definer functions
- Status: installed locally; not enforced; not deployed
- Superseded by: `docs/reports/STAGE_11_RLS_STAGE_E.md` (local enforcement)

Stage D adds the contexts and privileges a non-owner runtime role needs for
public reads and audit writes. The API still connects as the table owner and
`FORCE ROW LEVEL SECURITY` remains off.

## What changed

**Request context**

- `DatabaseRequestContext` gained `public`.
- `DatabaseService` writes `app.public` together with the existing
  `app.user_id`, `app.wiki_id`, `app.platform`, and `app.system`.
- New `@PublicRead()` marks public controllers. The interceptor sets
  `public: true` and runs the handler even when no user or Wiki is known.
- Public controllers marked:
  - `PublicPagesController` (`/public/wikis/:slug/pages`);
  - `PublicSearchController` (`/public/search`, `/public/wikis/:slug/search`);
  - `PublicMediaController` (`/public/wikis/:slug/media/:assetId`).

**Platform and support scoping**

- `request.platformAccess` becomes `app.platform=on` only on platform routes
  without a UUID Wiki parameter. Routes such as
  `GET /platform/wikis/:wikiId/support-view` keep the Wiki context instead, so
  platform access does not turn into a global bypass.
- `WikiPermissionGuard` and `PlatformPermissionGuard` run authorization lookups
  in `{ system: true }`. The request handler itself runs in its scoped context.
- `TenantContextService.resolve` runs hostname/slug lookups in
  `{ system: true }`, because host resolution happens before a tenant is known.

**Migration `018_rls_stage_d.sql`**

- `app_tenant_is_public()`.
- SECURITY DEFINER helpers:
  - `app_tenant_public_wiki(uuid)`;
  - `app_tenant_public_page(uuid)`;
  - `app_tenant_public_thread(uuid)`.
- Public select policies:
  - `wikis`: active and `public`/`unlisted`;
  - `pages`: published, not deleted, in a public/unlisted active Wiki;
  - `page_revisions`, `page_categories`, `page_tags`: public pages only;
  - `wiki_categories`, `wiki_tags`, `wiki_themes`,
    `wiki_community_settings`: public/unlisted active Wikis;
  - `media_assets`: ready, not deleted, public/unlisted active Wiki;
  - `search_documents`: public/unlisted, published, public/unlisted active Wiki;
  - `discussion_threads`: visible, discussions enabled, public/unlisted active
    Wiki;
  - `discussion_posts`: visible posts on visible public threads.
- No public policy for domains, memberships, roles, reports, moderation,
  notifications, feedback, platform tables, or audit events.
- `audit_events_chain()` and `audit_verify_chain()` are now `SECURITY DEFINER`
  with `search_path = public, pg_temp`; execute is revoked from `PUBLIC` and
  granted to `kuroha_app` when that role exists. This lets the runtime role
  append and verify audit events without direct `audit_chain_state` access.

## Verification

`pnpm --filter @kuroha/api db:verify-rls` now also checks:

| Case | Expected | Result |
|---|---|---|
| Public context, public active Wiki | visible | pass |
| Public context, private Wiki | hidden | pass |
| Public context, private published page | hidden | pass |
| Public context, feedback and audit | zero rows | pass |
| Runtime role inserts an audit event | `42501` avoided; trigger appends | pass |
| Platform route without Wiki id | `app.platform=on` | unit test |
| Platform route with Wiki id | no platform bypass | unit test |
| Public read metadata | public context | unit test |

Local migration output: `018_rls_stage_d.sql` applied to `kuroha` and
`kuroha_test`. `db:verify-rls` printed:

```text
RLS verification passed:
  - cross-tenant select/update/delete returned no rows
  - cross-tenant feedback and page inserts were rejected with 42501
  - missing context returned no rows
  - Wiki context was scoped to one Wiki
  - public context saw only published content in a public Wiki
  - the audit trigger appended as a non-owner role
  - platform and system contexts saw all fixtures
```

## Remaining before enforcement

- The API still connects as `kuroha`; owner bypass keeps runtime unchanged.
- `FORCE ROW LEVEL SECURITY` is off.
- The full API and Playwright suites have not run as `kuroha_app`.
- Worker and background jobs do not have a dedicated role. The current worker
  has no tenant database queries.
- Restore and migration scripts still run as the owner.
- Identity tables used by better-auth remain outside RLS.
- A production cut-over needs connection-string rotation, a staging run, a
  restore drill, and rollback evidence.

## Reproduce

```bash
pnpm --filter @kuroha/api db:migrate
pnpm --filter @kuroha/api db:verify-rls
pnpm --filter @kuroha/api test -- request-context.e2e-spec.ts rls.e2e-spec.ts
```
