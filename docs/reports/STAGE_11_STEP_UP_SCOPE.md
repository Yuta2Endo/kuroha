# Stage 11: Step-Up Grant Scopes (Phase 1)

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: step-up grant storage and API plumbing

## Why

A step-up grant confirmed the account for the whole session. One password, TOTP,
or passkey confirmation unlocked every privileged platform and Wiki mutation until
the grant expired. The security review recorded this as the largest remaining
local gap: a stolen browser session with an active grant could perform any
privileged action, not only the one the user intended.

Phase 1 adds the scope schema and API plumbing without changing the default
client behavior. It establishes the data model and guard contract for the later
UI and enforcement phase.

## Design

A new migration adds `scope` to `step_up_grants` with a default of `*`. Existing
rows become wildcard grants. The unique index moves from `(session_id)` to
`(session_id, scope)`, so one session can hold several scoped grants. Passkey
challenges also carry the scope requested when the challenge was created.

The scope catalog is the union of `PLATFORM_PERMISSIONS` and `WIKI_PERMISSIONS`.
The API exposes `isStepUpScope` and rejects unknown values with 400
`STEP_UP_SCOPE_INVALID`.

`GET /api/v1/auth/step-up` returns the active scopes in addition to `active` and
`expiresAt`. `POST /api/v1/auth/step-up` accepts an optional `scope`; omitting it
stores `*`, while an explicit value is validated and stored with the grant.
`POST /api/v1/auth/step-up/passkey/options` accepts an optional `{scope}` and
stores it with the one-time challenge. Passkey verification reads the scope from
the challenge.

Platform and Wiki guards now pass their required permission to `requireGrant`.
A grant satisfies the guard when it contains that exact scope or the wildcard
`*`. Existing unscoped confirmations therefore keep current behavior, while a
client that requests a scope receives a grant that only unlocks that permission.

The `auth.step_up` audit row keeps `{method}` for wildcard grants and records
`{method, scope}` for explicit scopes.

## Tests

`apps/api/test/step-up.e2e-spec.ts` now verifies:

- inactive and revoked status bodies include `scopes: []`;
- a confirmation scoped to `platform:flags_manage` returns that scope, records it
  in the audit metadata, allows the feature-flag mutation, and does not satisfy a
  different platform permission;
- a second confirmation scoped to `platform:staff_manage` adds a second row and
  the status lists both scopes;
- an unknown scope returns 400 `STEP_UP_SCOPE_INVALID`;
- passkey options store the requested scope with the challenge.

The pre-existing unscoped platform test continues to confirm a wildcard grant and
perform a scoped guard check.

The password-change E2E was made stable while running this suite: after a
successful credential change, a failed session/list refresh no longer turns the
success into an error, and the test asserts the persisted `Password changed`
history row instead of racing a second sign-in audit write.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 9 files / 63 tests.
- API tests: 16 suites / 100 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 55 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean, 474 tracked files.

## Residual gaps

- The account UI still sends no scope, so ordinary confirmations remain
  session-wide wildcard grants. Removing that default is phase 2.
- There is no 403 challenge/retry flow that tells the UI which scope to request.
- Scoped enforcement only applies when a client explicitly requests a scope; the
  guard does not reject a wildcard grant.
- The scope catalog is API-local rather than a shared contract export.
- Passkey challenges are one per session and a new options request replaces the
  previous challenge and scope.
- The audit history UI shows the method but not the scope.
- Grant positions are not signed; a client can still edit its own cursor-like
  position, though grants are server-side rows.
- There is no independent security review of the scope model.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand step-up
```

## Files

- `apps/api/db/migrations/023_step_up_scope.sql`
- `apps/api/src/step-up/step-up.scope.ts`
- `apps/api/src/step-up/step-up.service.ts`
- `apps/api/src/step-up/step-up.controller.ts`
- `apps/api/src/step-up/step-up.dto.ts`
- `apps/api/src/step-up/step-up-passkey-options.dto.ts`
- `apps/api/src/platform/platform-permission.guard.ts`
- `apps/api/src/tenancy/wiki-permission.guard.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `apps/web/lib/step-up-api.ts`
- `apps/web/components/auth/account-panel.tsx`
- `apps/web/e2e/auth.spec.ts`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/adr/0013-production-hardening.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_STEP_UP_SCOPE.md`
