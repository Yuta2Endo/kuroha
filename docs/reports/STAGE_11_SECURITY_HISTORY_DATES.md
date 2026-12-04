# Stage 11: Security History Date Range Filters

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: account-visible authentication history

## Why

Security history could be filtered by category but not by time. Reconstructing an
incident meant paging through every event. The category-filter report recorded the
missing date range as a residual.

## API

`GET /api/v1/auth/security-events` accepts two optional ISO-8601 query parameters:

- `from` includes events created at or after the instant;
- `to` excludes events created at or after the instant.

Both compose with `category` and `cursor`. The service parses the values and
returns 400 `SECURITY_EVENT_RANGE_INVALID` when `from` is not before `to`. Invalid
timestamps are rejected by DTO validation as 400.

The cursor is still an opaque `(created_at, id)` pair. It carries no copy of the
filters, so a client that changes category or range must discard the cursor and
start from the first page. The web UI does that.

## Web

The account security panel adds `From` and `To` date inputs under the category
selector, with `Apply dates` and, when a range is active, `Clear dates`.

Dates are interpreted as local calendar days. The client sends the local start of
the `from` day and the local start of the day after `to`, so `to` is exclusive and
the selected end day is included. Invalid or reversed input is rejected in the
browser before a request is made.

An empty result with any active filter reads `No activity matches these filters.`

## Tests

`apps/api/test/security-events.e2e-spec.ts` seeds four events across ten minutes
and verifies:

- an inclusive/exclusive window with a page size of one returns the correct event
  and cursor, then the next page with the same range;
- an open-ended `from` returns the newer events;
- a reversed range returns 400 `SECURITY_EVENT_RANGE_INVALID`;
- a malformed timestamp returns 400.

The identity E2E flow applies a year-2000 range, sees the filtered empty message,
clears the range, and sees the recorded sign-in again.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 52 tests.
- API tests: 16 suites / 97 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 51 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean, 462 tracked files.

## Residual gaps

- The cursor is not bound to the category or date range. A client that keeps a
  cursor while changing filters can receive a page computed with different
  filters. The account UI resets the cursor, but the API does not enforce it.
- Date inputs use the browser's local timezone. There is no timezone selector or
  display of the instant actually queried.
- There is no free-text search, multi-category selection, or total count.
- The API validates timestamps and ordering; the UI tests valid dates but does not
  surface every server error shape.
- Audit writes remain best-effort and can be lost without failing the auth flow.
- There is no independent security or accessibility review of the new controls.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand security-events
pnpm --filter @kuroha/web exec playwright test apps/web/e2e/auth.spec.ts --project=desktop-chromium
```

## Files

- `apps/api/src/auth/security-events.controller.ts`
- `apps/api/src/auth/security-events.dto.ts`
- `apps/api/src/auth/security-events.service.ts`
- `apps/api/test/security-events.e2e-spec.ts`
- `apps/web/components/auth/security-history.tsx`
- `apps/web/e2e/auth.spec.ts`
- `apps/web/lib/security-api.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY_FILTERS.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY_DATES.md`
