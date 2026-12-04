# Stage 11: Step-Up Challenge and Retry (Phase 2a)

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: 403 scope advertising and the web in-place confirmation flow

## Why

Phase 1 added scoped grants, but the web client still opened a confirmation form
from account settings without a scope. A user had to know in advance that an
action would need confirmation, unlock every sensitive action, and only then
perform the mutation. The guards also returned a bare `STEP_UP_REQUIRED`, so a
client could not tell which permission to confirm.

Phase 2a connects the two halves: the API names the required scope, and the web
client confirms that exact scope in place, then retries the original request.

## Design

`requireGrant` now includes the required `scope` in the 403
`STEP_UP_REQUIRED` response. `AllExceptionsFilter` passes an optional `scope`
field through; every other error body is unchanged.

On the web, `lib/api-request.ts` is the single JSON request helper. When a
response is 403 `STEP_UP_REQUIRED` with a string `scope` and the code is running
in a browser, it waits for `requestStepUpConfirmation(scope)` and retries the
same request once. A second 403 is surfaced as an error so the retry cannot loop.
The step-up endpoints themselves opt out, so confirming never opens another
dialog.

`lib/step-up-challenge.ts` is the bridge between requests and the dialog. It
deduplicates concurrent requests for the same scope, queues different scopes one
at a time, and rejects waiters on cancel or when the dialog unmounts.

`components/auth/step-up-gate.tsx` is mounted in the root layout. It shows a
modal with the confirmable methods for the account, sends the requested scope to
the password, TOTP, or passkey endpoint, traps Tab focus, supports Escape to
cancel, and returns focus to the page after completion. The dialog names the
action in plain language and states that the confirmation is limited to it.

`wiki-api.ts`, `platform-api.ts`, `community-api.ts`, `feedback-api.ts`, and
`security-api.ts` now delegate to the shared helper, so every authenticated JSON
call participates. `exportWiki` keeps its blob response but gains the same
one-shot challenge and retry.

## Behavior

- A privileged mutation without a matching grant returns 403 with the required
  scope; the browser opens the dialog without losing the user's form input.
- Confirming creates a grant for exactly that permission and retries the
  mutation; an active grant for a different permission does not satisfy it.
- Two concurrent requests to the same permission share one dialog.
- Cancelling the dialog fails the original request with the API error; nothing
  is retried.
- Server-side rendering has no dialog and surfaces the 403 unchanged.
- The account settings form is still a deliberate broad unlock and writes the
  wildcard `*`. Removing it is phase 2b.

## Tests

`apps/web/lib/step-up-challenge.test.ts` covers same-scope deduplication,
different-scope sequencing, cancellation, and unmount rejection.

`apps/web/lib/api-request.test.ts` covers scope forwarding, the one-shot retry
with the original method and body, opt-out for the step-up endpoints, cancelled
confirmations, missing scopes, and ordinary error messages.

`apps/api/test/step-up.e2e-spec.ts` now asserts that platform and Wiki denials
name `platform:flags_manage`, `platform:staff_manage`, and `wiki:update`.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 11 files / 72 tests.
- API tests: 16 suites / 100 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 55 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean, 474 tracked files.

## Residual gaps

- The account settings form still creates wildcard `*` grants, so a user can
  choose a broad unlock; phase 2b removes it and rejects unscoped grants.
- Passkey challenges remain one per session; a new options request replaces the
  previous challenge and scope.
- The dialog does not render a per-scope permission description from a shared
  contract; the label map is web-local.
- There is no E2E test of the dialog because the local Playwright environment
  leaves `REQUIRE_PLATFORM_STEP_UP` and `REQUIRE_WIKI_STEP_UP` disabled. The
  bridge and retry are unit-tested; an end-to-end run needs a step-up-enabled
  environment.
- A challenge opened by a background prefetch could interrupt the user; only
  mutations trigger it today.
- The audit history still shows the method but not the scope.
- No independent review of the dialog or scope model.

## Reproduce

```powershell
pnpm exec vitest run apps/web/lib/api-request.test.ts apps/web/lib/step-up-challenge.test.ts
pnpm --filter @kuroha/api exec jest --runInBand step-up
```

## Files

- `apps/api/src/common/all-exceptions.filter.ts`
- `apps/api/src/step-up/step-up.service.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `apps/web/lib/api-request.ts`
- `apps/web/lib/step-up-challenge.ts`
- `apps/web/lib/step-up-challenge.test.ts`
- `apps/web/lib/api-request.test.ts`
- `apps/web/lib/wiki-api.ts`
- `apps/web/lib/platform-api.ts`
- `apps/web/lib/community-api.ts`
- `apps/web/lib/feedback-api.ts`
- `apps/web/lib/security-api.ts`
- `apps/web/lib/step-up-api.ts`
- `apps/web/components/auth/step-up-gate.tsx`
- `apps/web/app/layout.tsx`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/adr/0013-production-hardening.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_STEP_UP_CHALLENGE.md`
