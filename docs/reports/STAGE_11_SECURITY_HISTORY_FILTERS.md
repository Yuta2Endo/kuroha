# Stage 11: Filter Account Security History

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: category filters for the signed-in account's authentication history

## Why

The account security history could load older events but had no way to narrow the
list. Sign-ins and generic session endings grow quickly, so finding a password
change, MFA change, or passkey event meant scanning pages. The residual was
recorded in `docs/reports/STAGE_11_SECURITY_HISTORY.md`.

## API

`GET /api/v1/auth/security-events` accepts an optional `category` query parameter:

- `all` (default)
- `sign-in`
- `session`
- `password`
- `mfa`
- `passkey`
- `step-up`

The controller validates it with the shared `SECURITY_EVENT_CATEGORIES` list from
`@kuroha/contracts`. An unknown value returns 400 validation error.

The service maps categories to fixed action lists, never to client-supplied SQL:

| Category | Actions |
|---|---|
| `sign-in` | `auth.signed_in` |
| `session` | `auth.session_ended` |
| `password` | `auth.password_changed`, `auth.password_reset` |
| `mfa` | `auth.mfa_enrolment_started`, `auth.mfa_enabled`, `auth.mfa_disabled` |
| `passkey` | `auth.passkey_added`, `auth.passkey_removed` |
| `step-up` | `auth.step_up`, `auth.step_up_revoked` |

`all` applies no action list. The actor filter `actor_user_id = $1` remains in
place, and the database RLS policy still scopes the rows independently. Cursor
pagination composes with the category filter; the cursor itself stays an opaque
`(createdAt, id)` key.

## Web

The `Security activity` card now has a `Show` select with the same categories.
Changing it clears the current list and cursor, requests the first filtered page,
and disables `Load more` until that page arrives. `Load more` sends the current
category with the cursor.

The empty message distinguishes an account with no events from a filter with no
matches:

- `No authentication changes have been recorded yet.`
- `No activity matches this filter.`

`Refresh` reloads the selected category. Existing labels, timestamps, and
best-effort audit behavior are unchanged.

## Security properties

- A caller cannot request another user's events: the user id comes from the
  session, and the query is additionally scoped by RLS.
- Category values are validated against a fixed enum and mapped server-side; no
  action text from the client reaches SQL.
- The endpoint remains read-only and writes no audit event.
- Filtering does not change the response shape, cursor format, or page limits.

## Tests

`apps/api/test/security-events.e2e-spec.ts` adds one test with events across every
category, including an unmapped `auth.*` action:

- each of the six categories returns only its mapped actions;
- `all` returns the newest events across categories;
- an unknown category returns 400.

The existing identity-flow browser test now switches the `Show` filter to sessions,
asserts the filtered empty state, switches to sign-ins, reasserts the sign-in
event, and returns to all activity. It runs on desktop and mobile Chromium.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 44 tests.
- API tests: 16 suites / 94 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 49 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean.

## Residual gaps

- There is no free-text search or multi-category selection. Date range filtering
  was added in `docs/reports/STAGE_11_SECURITY_HISTORY_DATES.md`.
- A cursor is not bound to a category. The web client resets it on filter change;
  direct API callers must do the same or may skip events.
- Pagination remains forward-only with no total count.
- Audit writes remain best-effort, not fail-closed.
- The UI has no dedicated test for the API validation error path.
- No independent security review has validated the filter or pagination behavior.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand security-events
pnpm exec playwright test apps/web/e2e/auth.spec.ts -g "registers, verifies, signs in"
```

## Files

- `packages/contracts/src/index.ts`
- `apps/api/src/auth/security-events.dto.ts`
- `apps/api/src/auth/security-events.controller.ts`
- `apps/api/src/auth/security-events.service.ts`
- `apps/api/test/security-events.e2e-spec.ts`
- `apps/web/lib/security-api.ts`
- `apps/web/components/auth/security-history.tsx`
- `apps/web/e2e/auth.spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY_FILTERS.md`
