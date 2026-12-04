# Stage 11: Platform Audit Pagination

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: platform audit explorer

## Why

Platform audit history had its own pagination but no visible total, and its cursor
carried only `(created_at, id)`. A client could fetch a page with one action or
tenant filter, then reuse the cursor with different filters. Account security
history already had both behaviors; the latest security-history report recorded
the platform gap as a residual.

## API

`GET /api/v1/platform/audit` now returns:

```json
{
  "events": [],
  "nextCursor": null,
  "total": 0
}
```

`total` counts every event matching the effective `action`, `actorUserId`,
`wikiId`, `targetType`, `from`, and `to` filters. It ignores `cursor` and `limit`.
`from` and `to` remain inclusive for platform audit.

The cursor is now `v1|<created_at>|<event id>|<fingerprint>`, base64url encoded. The
fingerprint is the first 22 characters of a SHA-256 hash over the normalized filter
values. Page size is deliberately excluded, so a client may change `limit` while
paging with the same cursor.

- Reusing a cursor with different filters returns 400 `AUDIT_CURSOR_MISMATCH`.
- A malformed or legacy cursor returns 400 `AUDIT_CURSOR_INVALID`.
- Invalid dates or a reversed `from`/`to` range return 400 `AUDIT_FILTER_INVALID`.

The list and count queries run together. The count uses only the filter clauses;
the page query adds the cursor position and fetches one extra row to decide whether
`nextCursor` exists.

## Web

The audit explorer tracks the total from every page and shows
`Showing X of Y events` beside `Load older events`. The line updates after loading
older events and is hidden when no events are loaded.

## Tests

`apps/api/test/platform.e2e-spec.ts` now checks:

- a filtered audit list reports `total: 1`;
- the first and second pages report the same total;
- the cursor works with the same filters and a changed page size;
- changing the action filter or actor filter with the same cursor returns
  400 `AUDIT_CURSOR_MISMATCH`;
- a reversed date range returns 400 `AUDIT_FILTER_INVALID`;
- a malformed cursor returns 400 `AUDIT_CURSOR_INVALID`.

The focused platform suite passes with 6 tests.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 52 tests.
- API tests: 16 suites / 98 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 51 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean, 466 tracked files.

## Residual gaps

- The cursor fingerprint is not signed. A client can edit the timestamp or event
  id while keeping a valid fingerprint for the same filters, skipping or repeating
  rows. Pagination is not a security boundary, and the event list remains limited
  to staff with `platform:audit_read`.
- The count query runs on every page, including cursor pages, and scans the
  filtered audit set each time.
- The total is a point-in-time number; events written between pages change it.
- The cursor version change invalidates cursors handed out before this release.
- Date inputs use the browser's local timezone; there is no timezone selector.
- There is no browser E2E test for the platform audit count because the platform
  E2E spec only covers access restriction; the new behavior is covered by API
  tests, typecheck, and build.
- There is no independent security or accessibility review.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand platform
```

## Files

- `packages/contracts/src/index.ts`
- `apps/api/src/platform/platform-audit.service.ts`
- `apps/api/test/platform.e2e-spec.ts`
- `apps/web/components/platform/audit-explorer.tsx`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY_TOTAL.md`
- `docs/reports/STAGE_11_PLATFORM_AUDIT_PAGINATION.md`
