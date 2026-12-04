# Stage 11: Security History Pagination

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: forward pagination for the current account's authentication history

## Why

`GET /api/v1/auth/security-events` returned the newest 25 events and could not
load older ones. That was recorded as a residual in
`docs/reports/STAGE_11_SECURITY_HISTORY.md`: active accounts could lose earlier
sign-ins, factor changes, and session ends from view even though the audit rows
still existed. The card now has a `Load more` action backed by an opaque cursor.

## API

`GET /api/v1/auth/security-events` accepts optional query parameters:

- `limit`: integer 1–100; defaults to 25.
- `cursor`: the `nextCursor` value from a previous response.

The response is now:

```json
{
  "events": [
    {
      "id": "…",
      "action": "auth.signed_in",
      "metadataRedacted": { "method": "password" },
      "createdAt": "2026-12-05T10:05:00.000Z"
    }
  ],
  "nextCursor": "MjAyNi0xMi0wNVQxMDowNTowMC4wMDBafDAxOWFi…"
}
```

`nextCursor` is `null` on the last page. The server fetches one extra row to
decide whether another page exists, so a full page does not imply a next page.

## Cursor design

The cursor is base64url over `createdAt|id`. The query uses:

```sql
where actor_user_id = $1 and action like 'auth.%'
  and (created_at, id) < ($3::timestamptz, $4::uuid)
order by created_at desc, id desc
limit $2
```

The id tie-breaker prevents duplicates and gaps when multiple events share a
timestamp. The cursor is opaque to clients but is not signed and contains no
secret. Tampering can only select a different position inside the caller's own
`actor_user_id` scope; it cannot cross users or expose Wiki activity. A malformed
cursor returns 400 `SECURITY_EVENT_CURSOR_INVALID`.

`limit` is validated as 1–100 and transformed to a number; invalid values fail
the normal validation envelope.

## Web

`apps/web/lib/security-api.ts` builds the query string and returns the contract
type unchanged. `SecurityHistory` keeps `nextCursor` in state and renders a
`Load more` button while another page exists. Loading more appends to the current
list, clears a previous error, and disables the refresh action while in flight.
Refresh starts a new first page and resets the cursor.

## Tests

`apps/api/test/security-events.e2e-spec.ts` now has 5 tests:

1. Returns only the caller's `auth.*` events, newest first, and `nextCursor` is
   null for a short list.
2. Returns `{events:[], nextCursor:null}` when no matching events exist.
3. Paginates with `limit=2`, then loads the older page with the returned cursor
   without duplicates, ending with `nextCursor:null`.
4. Rejects a malformed cursor with 400 `SECURITY_EVENT_CURSOR_INVALID`.
5. Rejects an unauthenticated request with 401.

The web card is covered by typecheck and build. There is no component-level test
for the `Load more` transition, and the E2E suite does not seed enough events to
click it.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 42 tests.
- API tests: 16 suites / 91 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 47 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean.

## Residual gaps

- Pagination is forward-only from newest to oldest; there is no page number,
  total count, date range, or action filter.
- The cursor is not signed. This is acceptable because the query is always
  scoped to the authenticated actor, but it is not an authorization token.
- Audit writes remain best-effort, so missing rows cannot be recovered by
  pagination.
- No component or browser test exercises `Load more`.
- No independent security review has validated the cursor or UI behavior.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand security-events
pnpm typecheck
pnpm test
```

## Files

- `packages/contracts/src/index.ts`
- `apps/api/src/auth/security-events.dto.ts`
- `apps/api/src/auth/security-events.service.ts`
- `apps/api/src/auth/security-events.controller.ts`
- `apps/api/test/security-events.e2e-spec.ts`
- `apps/web/lib/security-api.ts`
- `apps/web/components/auth/security-history.tsx`
- `docs/06_API_CONTRACT.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY_PAGINATION.md`
