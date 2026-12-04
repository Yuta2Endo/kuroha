# Stage 11: Sign Out Other Sessions

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: account session management

## Why

Account settings could revoke one session at a time. A user who suspected a
compromised device or lost laptop had to click every other session individually,
and the UI did not state that the current session would be kept. The session audit
report also documented that bulk revocation had no dedicated control.

## What changed

`apps/web/lib/auth-api.ts` adds `revokeOtherSessions()`, which calls Better Auth
`authClient.revokeOtherSessions()` (`POST /revoke-other-sessions`), raises
`AuthApiError` on failure, and notifies auth listeners on success.

The Sessions card in `apps/web/components/auth/account-panel.tsx` now shows a
`Sign out other sessions` secondary button whenever more than one active session
is listed. The action:

1. calls Better Auth to delete every session except the current one;
2. removes the revoked sessions from local state;
3. keeps the current session and its cookie;
4. shows `Other sessions were signed out.`;
5. shows `Other sessions could not be signed out.` on failure.

Individual `Revoke` buttons are disabled while the bulk action is running, and the
bulk button is disabled while a single revocation is running. The current session
row keeps its `Current` badge and cannot be revoked from this control.

## Audit behavior

Better Auth deletes each other session through the existing session-deletion
hook, so every removed session writes one generic `auth.session_ended` event with
empty metadata. The event does not include the session token, IP address, or user
agent, and it does not claim that the cause was bulk revocation. The current
session produces no event because it is not deleted.

## Tests

`apps/web/lib/auth-api.test.ts` adds two unit tests:

1. `revokeOtherSessions()` calls the Better Auth client and resolves.
2. A Better Auth error becomes an `AuthApiError` with the original message and
   code.

`apps/web/e2e/auth.spec.ts` adds `signs out other sessions from account settings`:

- registers, verifies, and signs in;
- creates a second session through an isolated request context;
- reloads the account page and confirms one non-current `Revoke` button;
- clicks `Sign out other sessions`;
- asserts the success notice and no remaining `Revoke` buttons;
- asserts the second context's `get-session` now returns `null`;
- asserts the page's current session still belongs to the same account.

The test runs on desktop and mobile Chromium.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 44 tests.
- API tests: 16 suites / 93 tests (unchanged; the intentional 503 log comes from
  the mocked TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 49 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean.

## Residual gaps

- The generic `auth.session_ended` audit rows do not distinguish the bulk action
  from single revocation, sign-out, expiry, or password-reset cleanup.
- Bulk revocation writes one row per deleted session, which can add several
  similar entries to the newest-25 security history.
- Bulk sign-out now shows the number of other sessions and asks for inline
  confirmation; see `STAGE_11_SESSION_CONFIRMATION.md`. Per-device details beyond
  the existing session list are still absent.
- The action has no IP address, device fingerprint, or geolocation evidence.
- Audit writes remain best-effort, not fail-closed.
- No independent security review has validated the control.

## Reproduce

```powershell
pnpm test -- auth-api
pnpm exec playwright test apps/web/e2e/auth.spec.ts -g "signs out other sessions"
```

## Files

- `apps/web/lib/auth-api.ts`
- `apps/web/lib/auth-api.test.ts`
- `apps/web/components/auth/account-panel.tsx`
- `apps/web/e2e/auth.spec.ts`
- `docs/RELEASE_READINESS.md`
- `docs/reports/STAGE_11_SESSION_AUDIT.md`
- `docs/reports/STAGE_11_SESSION_REVOCATION.md`
