# Stage 11: Security History Total Count

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: account-visible authentication history

## Why

The security history showed events and a `Load more` button but never said how many
events matched the current filters. A user investigating an incident could not tell
whether the list was complete, and the UI could not show progress through a long
history. The date-range and cursor reports recorded the missing total as a residual.

## API

`GET /api/v1/auth/security-events` now returns:

```json
{
  "events": [],
  "nextCursor": null,
  "total": 0
}
```

`total` is the number of `auth.*` events for the caller that match the effective
category and date range. It is independent of `limit` and `cursor`, so every page
of the same filtered list reports the same total unless new events are written.

The service runs a second count query alongside the page query. The list query
still fetches one extra row to decide whether a next cursor exists. The total uses
the same actor, category, and inclusive `from` / exclusive `to` predicates as the
page query.

## Web

When at least one event is loaded, the account panel shows `Showing X of Y events`
(or `event` when the total is one). The line updates when `Load more` succeeds and
is hidden while the list is loading or empty.

## Tests

`apps/api/test/security-events.e2e-spec.ts` asserts the total for:

- an unfiltered list scoped to the caller;
- the first and second pages of a paginated list;
- every category, including `all` with a page-size limit;
- a date range, an open-ended `from`, and the second page of that range;
- a cursor page, where the total remains the size of the full filtered set;
- an empty history, which returns `total: 0`.

The identity E2E flow checks that `Showing X of Y events` is visible after sign-in.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 52 tests.
- API tests: 16 suites / 98 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 51 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean, 465 tracked files.

## Residual gaps

- The count query runs on every page, including cursor pages. A very large history
  pays for a full filtered count each time.
- The total is a point-in-time number. Events written between the first page and a
  later page change the total reported on the later page.
- There is no free-text search, multi-category selection, or timezone selector.
- Platform audit history now has the same visible total and filter-bound cursor
  behavior; see `docs/reports/STAGE_11_PLATFORM_AUDIT_PAGINATION.md`.
- There is no independent security or accessibility review of the new count.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand security-events
pnpm exec playwright test apps/web/e2e/auth.spec.ts --project=desktop-chromium --grep "registers, verifies, signs in"
```

## Files

- `packages/contracts/src/index.ts`
- `apps/api/src/auth/security-events.service.ts`
- `apps/api/test/security-events.e2e-spec.ts`
- `apps/web/components/auth/security-history.tsx`
- `apps/web/e2e/auth.spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY_CURSOR.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY_DATES.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY_TOTAL.md`
