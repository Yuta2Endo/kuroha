# Stage 11: Step-Up Exact Scopes (Phase 2b)

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: remove wildcard grants and the account-settings broad unlock

## Why

Phase 1 added a scope column but kept unscoped confirmations working as wildcard
`*` grants. Phase 2a made the web confirm the exact permission named by a 403 and
retry once, but the account settings still offered a deliberate broad unlock, and
the API still accepted a confirmation without a scope. Both paths left a
session-wide grant that unlocked every privileged action for its TTL, which is the
gap the security review called out.

Phase 2b closes the compatibility path: every confirmation must name one
permission, and the wildcard no longer exists.

## Design

A new migration deletes existing wildcard grants and passkey challenges, drops the
`*` column default from both tables, and adds a check constraint that rejects `*`.
Grants remain unique per `(session_id, scope)`, so a session can still hold several
action-scoped confirmations at once.

`StepUpDto` and `StepUpPasskeyOptionsDto` now require `scope`. A missing scope
fails validation with `VALIDATION_ERROR`; an unknown value still returns 400
`STEP_UP_SCOPE_INVALID`. The service validates the scope against the union of
`PLATFORM_PERMISSIONS` and `WIKI_PERMISSIONS`, writes the grant for that exact
scope, and always audits `{method, scope}`.

`requireGrant` checks only the exact scope. If a guarded mutation reaches it
without a declared permission, the request is denied instead of falling back to
any active grant; all current platform and Wiki privileged routes declare a
permission, so this is a guard against future omissions.

The account-settings card no longer confirms anything. It shows whether the
session has active confirmations, lists the confirmed actions with their expiry,
and can clear them with `Lock now`. Confirmation happens in place through the
dialog from phase 2a. The human-readable scope labels moved to
`apps/web/lib/step-up-scope-labels.ts` so the dialog and the settings card use the
same wording.

## Behavior changes

- `POST /api/v1/auth/step-up` without `scope` returns 400 `VALIDATION_ERROR` and
  writes no grant or audit row.
- `POST /api/v1/auth/step-up/passkey/options` requires `{scope}`.
- Existing `*` grants and challenges are deleted by the migration; sessions must
  confirm again per action.
- A grant for one permission does not satisfy the guard for another, and there is
  no session-wide grant left to satisfy anything.

## Tests

`apps/api/test/step-up.e2e-spec.ts` now confirms every success path with an exact
scope, asserts `{method, scope}` audit metadata for password and TOTP, asserts the
403 body still names the required permission, rejects a second permission with the
first grant active, and adds coverage that a missing scope writes neither a grant
nor an audit row. Passkey options are tested with a stored scope and rejected when
the scope is missing.

The E2E password-change test now creates a scoped grant before changing the
password, and still verifies that the credential change removes every grant. The
passkey E2E keeps registration and passwordless sign-in coverage but no longer
uses the removed settings form; see the residual gap below.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 11 files / 72 tests.
- API tests: 16 suites / 102 tests, including 24 step-up tests (the intentional
  503 log comes from the mocked TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 55 passed, 1 skipped (desktop and mobile Chromium); the passkey spec no
  longer covers step-up because the broad-unlock form is gone.
- Secret scan: clean, 474 tracked files.

## Residual gaps

- The confirmation dialog is still not exercised end to end: the local Playwright
  server leaves `REQUIRE_PLATFORM_STEP_UP` and `REQUIRE_WIKI_STEP_UP` off, so no
  request produces the 403 that opens it. The bridge, retry, and API behavior are
  covered by unit and API tests.
- Successful passkey step-up is not covered by an automated test; the API suite
  covers options, scope storage, and every failure path, but not a valid assertion.
- Passkey challenges remain one per session: a new options request replaces the
  previous challenge and scope.
- Security history records the method but not the scope of `auth.step_up`.
- The scope catalog and labels live in the API and web respectively, not in a
  shared contract export.
- A background prefetch that hits a guarded endpoint can open the dialog while the
  person is doing something else; the dialog is cancellable but not queued by
  intent.
- There is no independent review of the scope model or the dialog.

## Reproduce

```powershell
$env:MIGRATION_DATABASE_URL='postgresql://kuroha:kuroha_local_dev@localhost:5432/kuroha_test'
pnpm --filter @kuroha/api db:migrate
pnpm --filter @kuroha/api exec jest --runInBand step-up
```

## Files

- `apps/api/db/migrations/024_step_up_exact_scope.sql`
- `apps/api/src/step-up/step-up.scope.ts`
- `apps/api/src/step-up/step-up.service.ts`
- `apps/api/src/step-up/step-up.dto.ts`
- `apps/api/src/step-up/step-up-passkey-options.dto.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `apps/web/lib/step-up-api.ts`
- `apps/web/lib/step-up-scope-labels.ts`
- `apps/web/components/auth/step-up-gate.tsx`
- `apps/web/components/auth/step-up-settings.tsx`
- `apps/web/e2e/auth.spec.ts`
- `apps/web/e2e/passkey.spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/adr/0013-production-hardening.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_STEP_UP_EXACT_SCOPE.md`
