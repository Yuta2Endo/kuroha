# Stage 11: Confirmation Polish

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: per-session revoke confirmation and dialog keyboard behavior

## Why

Two small residuals remained after the step-up dialog work.

Account settings revoked a single session immediately from its `Revoke` button,
while signing out every other session already required an inline confirmation.
A single stray click could end another device's session with no way back.

The dialog's keyboard behavior was implemented but untested: Escape cancels, and
Tab should stay inside the dialog. Without a test, either could regress silently.

## Design

Revoking one session now follows the same inline pattern as the bulk action. The
first click opens a confirmation inside the session row, the destructive button
performs the revoke, and Cancel closes it. The confirmation is announced with
`aria-live="polite"`. The bulk confirmation and the per-session confirmation are
independent state, so opening one does not disturb the other.

The step-up spec gains two tests that run on both desktop and mobile:

- Escape closes the dialog, leaves the theme unchanged after a reload, and leaves
  the account locked, proving no grant was written;
- after the dialog opens, eight Tab presses and eight Shift+Tab presses all keep
  `document.activeElement` inside the dialog, then Cancel closes it.

## Tests

- `apps/web/e2e/auth.spec.ts` revocation test opens the confirmation, cancels it,
  asserts the `Revoke` button is still available, reopens it, confirms, and keeps
  the existing audit-history assertions.
- `apps/web/e2e/step-up-dialog.spec.ts` adds the Escape and focus-trap tests.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 13 files / 84 tests.
- API tests: 16 suites / 104 tests (the intentional 503 log comes from the mocked
  outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 67 passed, 1 skipped of 68; the skip is the pre-existing desktop
  mobile-menu test.
- Secret scan: clean, 494 tracked files.

## Residual gaps

- The focus-trap test checks containment, not the exact tab order or that focus
  returns to the triggering control after closing.
- The revoke confirmation is covered by E2E only, with no component-level test.
- The dialog still runs only in Chromium and only for the `wiki:update` scope.
- There is no independent review of the dialog's keyboard behavior.

## Reproduce

```powershell
pnpm exec playwright test apps/web/e2e/auth.spec.ts --grep "audits revocation of another session"
pnpm exec playwright test --project=step-up-dialog --project=step-up-dialog-mobile --grep "Escape|keyboard focus"
```

## Files

- `apps/web/components/auth/account-panel.tsx`
- `apps/web/e2e/auth.spec.ts`
- `apps/web/e2e/step-up-dialog.spec.ts`
- `docs/RELEASE_READINESS.md`
- `docs/adr/0013-production-hardening.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_CONFIRMATION_POLISH.md`
