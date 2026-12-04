# Stage 11: Bulk Session Sign-Out Confirmation

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: account settings session management

## Why

Signing out every other session was a single click with no summary. The button did
not say how many sessions would end, and an accidental click could sign the user
out of every other device. The UI specification requires confirmation for
destructive actions and an explicit summary for bulk actions.

## Behavior

When at least one other session exists, the sessions card shows:

- `Sign out other sessions (N)`, where `N` is the number of sessions other than
  the current one;
- after clicking, an inline confirmation: `Sign out N other session(s)? They will
  need to sign in again.`;
- a destructive `Confirm sign-out` button and a `Cancel` button.

`Cancel` returns to the count button without changing any session. Individual
`Revoke` buttons are disabled while the confirmation is open so the displayed
count cannot change underneath it. The confirmation closes after the request
finishes, whether it succeeded or failed.

The confirmation is inline, keyboard accessible, and uses the existing design
system rather than a browser `confirm()` dialog. `Cancel` receives initial focus
because it is the safe action.

## Tests

`apps/web/e2e/auth.spec.ts` test `signs out other sessions from account settings`
now:

- confirms the button reads `Sign out other sessions (1)`;
- opens the confirmation and checks the singular summary;
- cancels, then verifies the second session still resolves to the user;
- reopens the confirmation, confirms, and checks the success notice, the absence
  of other-session `Revoke` buttons, and that the second session is gone while the
  current session remains valid.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 52 tests.
- API tests: 16 suites / 97 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 51 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean, 463 tracked files.

## Residual gaps

- The confirmation has no per-device summary beyond the session list already on
  the page; it does not show IP address or geolocation.
- Bulk revocation still writes one generic `auth.session_ended` row per ended
  session, and the rows do not identify the bulk action.
- Audit writes remain best-effort, not fail-closed.
- If another tab creates a session while the confirmation is open, the count and
  the eventual set of revoked sessions can differ. The list is reloaded only when
  the page loads.
- There is no independent security or accessibility review of this control.

## Reproduce

```powershell
pnpm exec playwright test apps/web/e2e/auth.spec.ts -g "signs out other sessions" --project=desktop-chromium
```

## Files

- `apps/web/components/auth/account-panel.tsx`
- `apps/web/e2e/auth.spec.ts`
- `docs/RELEASE_READINESS.md`
- `docs/reports/STAGE_11_SESSION_REVOCATION.md`
- `docs/reports/STAGE_11_SESSION_CONFIRMATION.md`
