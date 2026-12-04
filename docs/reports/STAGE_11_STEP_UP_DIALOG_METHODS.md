# Stage 11: Step-Up Dialog Method Coverage

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: end-to-end coverage for every step-up method and both viewports

## Why

The confirmation dialog had end-to-end coverage only for the password path on
desktop Chromium. The passkey confirmation had no automated success test at all,
and the mobile viewport never rendered the dialog. Those were recorded residuals
of the earlier dialog increment.

Writing the authenticator test exposed a real defect: the API forwards the
session cookie to Better Auth's `/two-factor/verify-totp`, but it did not send an
`Origin` header. Better Auth rejects an unsafe request without an origin with 403
`MISSING_OR_NULL_ORIGIN`; the step-up service maps any unrecognized response to
503, so TOTP confirmation failed for every real account. The API test suite mocked
`fetch`, so it could not see the missing header.

## Design

The fix sends `origin: WEB_ORIGIN` on the internal verification call. The API
still does not decrypt the TOTP secret; it only presents the origin the web app
uses, which Better Auth already trusts.

The new Playwright tests run in the existing step-up-enabled server pair. Two
projects now share the spec:

- `step-up-dialog` on Desktop Chrome;
- `step-up-dialog-mobile` on Pixel 7.

Both point at `http://localhost:3002` and use the API on port 3003 with
`REQUIRE_PLATFORM_STEP_UP` and `REQUIRE_WIKI_STEP_UP` enabled.

The authenticator test enables TOTP through the auth API, verifies the enrolment
code, signs out, and signs back in through the UI with a fresh code. That mirrors
a real account instead of relying on the session created before enrolment. It then
creates a Wiki, saves a theme, chooses `Authenticator code` in the dialog, enters a
code, and checks that the retried save succeeds.

The passkey test registers a CDP virtual authenticator, adds a passkey from
account settings, then confirms the same Wiki change with `Passkey`.

## Coverage

The shared spec now proves:

- password confirmation unlocks exactly `wiki:update`, retries the save, persists
  the theme, shows the scope in account settings, and `Lock now` clears it;
- authenticator confirmation unlocks and saves with a TOTP code;
- passkey confirmation unlocks and saves with a WebAuthn assertion;
- cancelling writes no grant and leaves the theme unchanged;
- the password flow has no serious or critical axe violations.

Every scenario runs on desktop and mobile Chromium.

Supporting refactors: the TOTP generator moved to `apps/web/e2e/totp.ts`, and the
virtual authenticator setup moved into `apps/web/e2e/helpers.ts`, so the passkey
suite and the new tests share one implementation.

Running both dialog projects in parallel also exposed Better Auth's built-in
two-factor limit: the plugin allows three requests per ten seconds per IP and
path, and the six authenticator calls in the suite share one bucket. The
verification call returned 429, which the step-up service surfaces as the
retryable 503. The web auth config now reads `AUTH_TWO_FACTOR_RATE_LIMIT_MAX`
(default 3, unchanged in production) as a custom rule, and the Playwright servers
raise it for tests.

## Tests

- `apps/api/test/step-up.e2e-spec.ts` now asserts the internal verification call
  carries the web origin.
- `apps/web/e2e/step-up-dialog.spec.ts` covers password, authenticator, passkey,
  and cancellation, on both projects.
- `apps/web/e2e/auth.spec.ts` and `apps/web/e2e/passkey.spec.ts` use the shared
  helpers; behavior is unchanged.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 12 files / 79 tests.
- API tests: 16 suites / 102 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 63 passed, 1 skipped of 64; 55 default tests, 8 dialog tests across the
  desktop and mobile projects, and the pre-existing desktop mobile-menu skip.
- Secret scan: clean, 490 tracked files.

## Residual gaps

- Only the `wiki:update` scope is exercised through the dialog; platform
  permissions are covered by API tests.
- The step-up service used to map Better Auth's 429 to 503; it now returns 429
  `STEP_UP_RATE_LIMITED` with a retry window where one is known, covered by
  `STAGE_11_STEP_UP_RATE_LIMITS.md`. The E2E suite still raises the limit rather
  than driving the dialog through a real upstream 429.
- The dialog still runs only in Chromium, because the virtual authenticator uses
  the Chrome DevTools Protocol.
- Focus trap, Escape, and method switching are not asserted directly; axe and the
  successful submissions cover the main paths.
- `pnpm test:e2e` now runs eight dialog tests against four servers, so the suite
  is slower and uses more memory.
- There is no independent review of the scope model or the dialog.

## Reproduce

```powershell
pnpm exec playwright test --project=step-up-dialog
pnpm exec playwright test --project=step-up-dialog-mobile
```
## Files

- `apps/api/src/step-up/step-up.service.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `apps/web/e2e/helpers.ts`
- `apps/web/e2e/totp.ts`
- `apps/web/e2e/auth.spec.ts`
- `apps/web/e2e/passkey.spec.ts`
- `apps/web/e2e/step-up-dialog.spec.ts`
- `apps/web/lib/auth.ts`
- `playwright.config.ts`
- `.env.example`
- `docs/handover/CONFIGURATION.md`
- `docs/RELEASE_READINESS.md`
- `docs/adr/0013-production-hardening.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_STEP_UP_DIALOG_METHODS.md`
