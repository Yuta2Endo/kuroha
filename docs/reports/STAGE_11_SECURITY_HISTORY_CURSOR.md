# Stage 11: Filter-Bound Security History Cursors

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: account-visible authentication history pagination

## Why

Pagination cursors carried only a position. A client could request page one with
one category or date range, then send the returned cursor with different
filters. The API would compute the next page using the new filters from a
position created under the old ones, producing a mixed and misleading result.
The date-range report recorded this as a residual.

## Design

The cursor remains an opaque base64url token:

```text
v1|<created_at ISO timestamp>|<event id>|<fingerprint>
```

The fingerprint is the first 22 base64url characters of a SHA-256 over:

- the authenticated user id;
- the effective action list (`null` for `all`, otherwise the category's actions);
- the normalized `from` instant, or `null`;
- the normalized `to` instant, or `null`.

Page size is deliberately excluded, so a client may change `limit` between
pages. Timestamps are normalized through `Date.toISOString()`, so equivalent
offsets produce the same fingerprint.

On every request with a cursor the service recomputes the fingerprint from the
current query and compares it before running SQL:

- a valid cursor from different filters, a different category, or a different
  user returns 400 `SECURITY_EVENT_CURSOR_MISMATCH`;
- a malformed, truncated, wrong-version, or legacy cursor returns 400
  `SECURITY_EVENT_CURSOR_INVALID`.

The account UI already resets its cursor when filters change, so no web change
was needed. The check is now server-enforced for every client.

## Tests

`apps/api/test/security-events.e2e-spec.ts` adds a cursor-binding test:

- the same user, category, and range can fetch the next page;
- the same cursor with another category returns
  `SECURITY_EVENT_CURSOR_MISMATCH`;
- the same cursor with another `from` returns the mismatch code;
- the same cursor used by another user returns the mismatch code;
- changing only `limit` still succeeds.

The suite now has 9 tests. The existing malformed-cursor test still covers
`SECURITY_EVENT_CURSOR_INVALID`.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 52 tests.
- API tests: 16 suites / 98 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 51 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean, 464 tracked files.

## Residual gaps

- The position is not signed or HMAC-protected. A client can edit the timestamp
  or event id while keeping the fingerprint and skip or repeat rows; the result
  is still limited to the authenticated user's events and the bound filters.
- Changing the cursor version invalidates cursors already handed out during a
  deploy. Clients must restart from the first page.
- The fingerprint is not a security boundary against a malicious caller; it only
  prevents accidental filter mixing and cross-user reuse.
- Page size is not part of the binding by design.
- No free-text search or multi-category selection; a total count was added in
  `STAGE_11_SECURITY_HISTORY_TOTAL.md`.
- There is no independent security review of the cursor format.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand security-events
```

## Files

- `apps/api/src/auth/security-events.service.ts`
- `apps/api/test/security-events.e2e-spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY_DATES.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY_CURSOR.md`
