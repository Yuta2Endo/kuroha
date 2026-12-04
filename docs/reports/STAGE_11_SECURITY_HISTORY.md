# Stage 11: Account Security History

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: read-only authentication history for the signed-in account

## Why

Authentication factor changes were written to the append-only `audit_events`
table, but account settings had no way to show them. The residual was recorded in
`docs/reports/STAGE_11_AUTH_AUDIT.md`. Users and support staff could only inspect
audit rows through database access, which is not acceptable for routine account
security review.

## What changed

The API exposes `GET /api/v1/auth/security-events`. It is guarded by
`SessionGuard` and takes the user from the authenticated session, never from a
query or body parameter. The service selects only `auth.*` actions where
`actor_user_id` is that user, newest first, and returns:

```json
{
  "events": [
    {
      "id": "…",
      "action": "auth.mfa_enabled",
      "metadataRedacted": { "method": "totp" },
      "createdAt": "2026-12-05T10:05:00.000Z"
    }
  ]
}
```

The default page size is 25 and the service never returns more than 100 per
request. A `nextCursor` allows older events to be loaded without duplicates; the
cursor is an opaque base64url value over `(createdAt, id)`, and an invalid cursor
returns 400 `SECURITY_EVENT_CURSOR_INVALID`. A `category` parameter filters the
list to sign-ins, sessions, password changes, two-factor, passkeys, or step-up
events. The endpoint is read-only and does not write an audit event, so viewing
the history cannot recurse or alter the chain.

`metadataRedacted` is returned as stored. Factor and step-up writers only record
safe values such as `{"method":"totp"}`, `{"method":"password"}`, or
`{"count":10}`; passwords, TOTP secrets, backup codes, and credential material are
never stored in these events.

The account page now renders a `Security activity` card. It loads the endpoint on
mount, shows a refresh action, maps known actions to readable labels, and appends
the method when present:

- Signed in
- Session ended
- Password changed
- Two-factor enrolment started
- Two-factor authentication enabled / disabled
- Backup codes regenerated
- Passkey added / removed
- Sensitive action confirmed / locked

Unknown `auth.*` actions fall back to the raw action name. The card shows loading,
empty, and error states; failures do not block the other account controls.

## Tenant and RLS behavior

The query is scoped in application code to `actor_user_id = $1` with the session
user id. It is also covered by the existing `audit_events` select policy:
`actor_user_id = app_tenant_user_id()` is allowed, and `app.user_id` is set by
`RequestContextInterceptor` from the authenticated request. There is no path for
a caller to request another user's history or Wiki audit rows. No schema change
was required.

## Tests

`apps/api/test/security-events.e2e-spec.ts` covers the endpoint:

1. Returns only the caller's `auth.*` events, newest first, with metadata and ISO
   timestamps, while excluding `wiki.exported` and another user's events.
2. Paginates with `limit` and `nextCursor` without duplicates.
3. Filters by category and rejects an unknown category with 400.
4. Rejects an invalid cursor with `SECURITY_EVENT_CURSOR_INVALID`.
5. Returns `{events:[],nextCursor:null}` when the account has no matching events.
6. Rejects an unauthenticated request with 401.

`apps/web/e2e/auth.spec.ts` extends the MFA-enrolment audit test. After confirming
the audit row through the actor-scoped RLS context, it opens `/account` and
asserts the `Security activity` card shows `Two-factor enrolment started`. The
identity flow test asserts that a password sign-in appears as
`Signed in (password)`, switches the category filter to sessions and sign-ins, then
continues to sign out and verify one `auth.session_ended` event. Another test
revokes a second session. `apps/web/e2e/passkey.spec.ts` asserts
`Signed in (passkey)` after a virtual-authenticator sign-in. These tests run on
desktop and mobile Chromium.

`apps/web/lib/auth-audit.test.ts` has 15 tests covering event mapping and the
best-effort writer.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 36 tests.
- API tests: 16 suites / 84 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 45 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean.

## Residual gaps

- Audit writes remain best-effort, not fail-closed. A missing audit row is not
  reliably visible to the user as a gap.
- The history is limited to `auth.*` actions. Wiki and platform activity stay in
  their own audit views.
- There is no date range or free-text search; category filtering covers the known
  action groups. The newest 25 events are returned by default and each page is
  capped at 100.
- Pagination is forward-only from newest to oldest; there is no jump-to-page or
  total-count view.
- A cursor is not bound to the selected category. The web client resets it when the
  filter changes; API callers must do the same to avoid skipping events.
- Events are read-only in the UI. The card does not verify the hash chain; that
  remains the `audit:verify` script and platform tooling.
- No independent security review has validated the scoping or presentation.
- The E2E tests cover password and passkey sign-ins, MFA enrolment, sign-out, and
  one revocation path; other event types rely on API and unit coverage.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand security-events
pnpm exec playwright test apps/web/e2e/auth.spec.ts -g "audits the start of MFA enrolment"
```

## Files

- `packages/contracts/src/index.ts`
- `apps/api/src/auth/security-events.service.ts`
- `apps/api/src/auth/security-events.controller.ts`
- `apps/api/src/auth/auth.module.ts`
- `apps/api/test/security-events.e2e-spec.ts`
- `apps/web/lib/security-api.ts`
- `apps/web/components/auth/security-history.tsx`
- `apps/web/components/auth/account-panel.tsx`
- `apps/web/e2e/auth.spec.ts`
- `apps/web/e2e/passkey.spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/reports/STAGE_11_AUTH_AUDIT.md`
- `docs/reports/STAGE_11_SECURITY_HISTORY.md`
