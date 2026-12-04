# Stage 11: Step-Up Dialog End-to-End Coverage

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: Playwright coverage for the in-place confirmation dialog

## Why

The in-place confirmation dialog was covered by unit tests for the request bridge
and the one-shot retry, and by API tests for `403 STEP_UP_REQUIRED` with a scope.
No test opened the dialog end to end: the default Playwright web server leaves
`REQUIRE_PLATFORM_STEP_UP` and `REQUIRE_WIKI_STEP_UP` off, so no request ever
produced the 403 that triggers it. The dialog's method loading, form submission,
scope propagation, cancellation, and retry could regress without a failing gate.

## Design

Playwright starts a second API and web pair with step-up enabled, and a dedicated
project points at it.

- `step-up-dialog` project matches only `apps/web/e2e/step-up-dialog.spec.ts` and
  uses `http://localhost:3002` as its base URL.
- The default `desktop-chromium` and `mobile-chromium` projects ignore that spec,
  so the existing suite keeps running with guards disabled.
- API `3003` sets `REQUIRE_PLATFORM_STEP_UP` and `REQUIRE_WIKI_STEP_UP` to `true`,
  `WEB_ORIGIN=http://localhost:3002`, and validates sessions against
  `AUTH_INTERNAL_URL=http://localhost:3002/api/auth`.
- Web `3002` points both `NEXT_PUBLIC_API_BASE_URL` and `API_INTERNAL_URL` at API
  `3003`, and uses `BETTER_AUTH_URL`/`NEXT_PUBLIC_APP_URL` of `3002`.
- Both pairs share `kuroha_test`; every test creates its own account, and the
  second pair never runs the rest of the suite.

Two Next dev servers in one directory would contend for the same build directory
and lock, so `apps/web/next.config.ts` now accepts `NEXT_DIST_DIR` (default
`.next`). The second server writes `.next-step-up`, which is ignored by Git.

## Coverage

`apps/web/e2e/step-up-dialog.spec.ts` registers an account, signs in, and creates
a Wiki through the public form. It then changes the theme and saves it.

The confirmation test verifies:

- saving shows the dialog titled `Confirm this action` and names `change Wiki
  settings` as the limited action;
- the open dialog has no serious axe violations;
- confirming with the account password closes the dialog and retries the theme
  request, which succeeds with `Wiki theme saved.`;
- the theme persists across a reload;
- account settings show `Unlocked until`, the confirmed `change Wiki settings`
  scope, and `Lock now` clears it.

The cancellation test verifies:

- cancelling the dialog closes it and the settings page reports that the theme
  could not be saved;
- the theme is unchanged after a reload;
- account settings remain `Locked`, so no grant was written.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 12 files / 79 tests.
- API tests: 16 suites / 102 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 57 passed, 1 skipped across 58 tests; the two new tests run in the
  `step-up-dialog` project, while the default projects keep their previous
  coverage.
- Secret scan: clean.

## Residual gaps

- The new project runs on desktop Chromium only; the dialog is not exercised at
  the mobile viewport.
- Only password confirmation is exercised. TOTP and passkey confirmation remain
  covered by API and unit tests but not end to end.
- The spec triggers the Wiki `wiki:update` scope. A platform permission scope is
  proven by API tests but not through the dialog.
- The suite starts four local servers, so `pnpm test:e2e` is slower and uses more
  memory than before.
- The dialog's focus trap, Escape handling, and method switching are not asserted
  beyond what axe and the submission flow imply.
- There is still no independent review of the dialog or the scope model.

## Reproduce

```powershell
pnpm --filter @kuroha/config --filter @kuroha/contracts build
pnpm --filter @kuroha/api db:reset-test
pnpm exec playwright test --project=step-up-dialog
```

## Files

- `apps/web/e2e/step-up-dialog.spec.ts`
- `playwright.config.ts`
- `apps/web/next.config.ts`
- `eslint.config.mjs`
- `.gitignore`
- `docs/RELEASE_READINESS.md`
- `docs/adr/0013-production-hardening.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_STEP_UP_DIALOG_E2E.md`
