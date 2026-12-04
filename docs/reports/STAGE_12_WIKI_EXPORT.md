# Stage 12: Versioned Wiki export

- **Date:** 2026-12-05
- **Status:** Implemented and verified locally. Not deployed.
- **Scope:** First Stage 12 capability from D-18: read-only, tenant-scoped Wiki
  export. Import is deferred.

## Why

D-18 identified import/export formats as a Stage 12 capability. The product had
no way to take a portable copy of a Wiki. Import requires a format, validation,
conflict handling, and a trust decision for incoming content; export does not.
A read-only archive was therefore implemented first.

## What was built

`GET /api/v1/wikis/:wikiId/export` returns one UTF-8 JSON document:

- `format: "kuroha.wiki-archive"` and `formatVersion: 1`;
- `exportedAt`, `pageCount`, and Wiki metadata;
- categories and tags by slug and name;
- every non-deleted page, including drafts and archived pages;
- page slug, title, summary, status, language, and timestamps;
- current revision and, when present, published revision: edit summary,
  Markdown source, sanitized HTML, content hash, renderer version, author display
  name, and creation time.

Internal UUIDs are omitted. Binary media, full revision history, memberships,
domains, themes, and community content are not in the archive. See
`docs/adr/0014-wiki-archive-format.md`.

## Authorization and safety

- New `wiki:export` permission, granted to owner and admin roles only.
- The route is a GET, so it does not consume a step-up grant.
- `wiki:export` is in the owner/admin MFA permission set, so
  `REQUIRE_WIKI_OWNER_MFA=true` still requires two-factor authentication.
- Tenant isolation uses the existing `WikiPermissionGuard`, request context, and
  RLS. A non-member receives 404; an editor or member receives 403
  `WIKI_PERMISSION_DENIED`.
- Successful exports write `wiki.exported` to the hash-chained audit log with
  `{formatVersion, pageCount, includesDrafts: true}`. Titles and content are not
  audited.
- The response is bounded to 1,000 pages and 10 MiB of UTF-8 JSON. Above either
  limit the API returns 413 `WIKI_EXPORT_TOO_LARGE` without recording a
  successful export.
- Download headers set an attachment filename from the Wiki slug and export
  date, plus `Cache-Control: private, no-store`. The API exposes
  `Content-Disposition` through CORS so the browser can use the server-provided
  filename.
- The archive is plaintext and unsigned. It contains all page source and
  rendered content, so the operator must store and transfer it accordingly.

## Web

`/w/[slug]/settings` now has an Export card after Theme. It explains that owners
and admins can download the archive, that drafts are included, and that media is
not. The button calls the API with credentials, downloads the returned blob with
the server-provided filename, and reports API errors through the existing alert
pattern.

## Tests

`apps/api/test/wiki-export.e2e-spec.ts` adds 4 tests:

1. Owner export returns the versioned archive with both a draft and a published
   page, categories, tags, revision source and HTML, author display name,
   download headers, no internal UUIDs, and a `wiki.exported` audit record.
2. Admin is allowed; editor and member receive 403
   `WIKI_PERMISSION_DENIED`.
3. A different tenant receives 404 `WIKI_NOT_FOUND`; a soft-deleted page is
   excluded.
4. An archive above 10 MiB returns 413 `WIKI_EXPORT_TOO_LARGE` and writes no
   successful-export audit row.

`apps/web/e2e/workspace.spec.ts` adds a desktop and mobile Playwright test that
creates a Wiki and a draft page through the API, downloads the archive from the
settings page, checks the server-provided filename, and parses the downloaded
JSON.

The API suite uses the existing test app override for sessions and the trusted
test database. MFA enforcement is configured through the same permission set but
is not separately exercised in this suite.

## Gates

- `pnpm format`: clean.
- `pnpm lint`: clean except the known Next.js "Pages directory cannot be found"
  rule warning.
- `pnpm typecheck`: 7/7 packages.
- `pnpm test`: 7 files, 27 tests.
- `pnpm test:api`: 15 suites, 81 tests. The intentional 503 log is from the
  existing mocked TOTP outage test.
- `pnpm build`: production build succeeds; 47 web routes plus API and worker.
- `pnpm test:e2e`: 43 passed, 1 skipped on desktop and mobile Chromium.
- `pnpm security:secrets`: clean.

## Residual gaps

- Import is not implemented and needs a separate decision.
- The archive excludes media, full revision history, memberships, domains,
  themes, and community content.
- The 1,000-page and 10 MiB caps are local safety bounds, not owner-approved
  product limits, and the byte cap is not configurable.
- The archive is serialized in memory and measured before the response, so a
  near-limit export temporarily holds the document more than once.
- The export is not a transactional point-in-time snapshot: categories, tags,
  and pages are read in separate queries, so concurrent edits can cross the
  boundary.
- Archived sanitized HTML must not be trusted as import input without
  re-rendering or re-sanitizing.
- Exports are plaintext and unsigned.
- No scheduled or recurring export exists.

## Reproduce

```bash
pnpm --filter @kuroha/api test -- wiki-export.e2e-spec.ts
```

In the browser, sign in as a Wiki owner or admin, open the Wiki settings, and
choose "Export Wiki archive". The JSON file downloads with a name like
`my-wiki-export-2026-12-05.json`.

## Files

- `apps/api/src/tenancy/tenancy.types.ts`
- `apps/api/src/tenancy/wiki-access.service.ts`
- `apps/api/src/tenancy/wiki-permission.guard.ts`
- `apps/api/src/tenancy/wiki-export.service.ts`
- `apps/api/src/tenancy/wikis.controller.ts`
- `apps/api/src/tenancy/tenancy.module.ts`
- `apps/api/test/wiki-export.e2e-spec.ts`
- `packages/contracts/src/index.ts`
- `apps/web/lib/wiki-api.ts`
- `apps/web/components/wiki/wiki-settings.tsx`
- `docs/adr/0014-wiki-archive-format.md`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `README.md`
