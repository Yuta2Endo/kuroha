# Stage 11: Platform Session Maximum Age

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: platform-administration session lifetime

## Why

Better Auth sessions last 30 days. Platform staff can change tenant lifecycle,
staff roles, feature flags, support access, and audit views, so a stolen staff
browser session stays privileged for too long. The hardening ADR recorded a
shortened platform session lifetime as residual.

## Design

The API now carries the Better Auth session creation time in `AuthContext`.
`SessionGuard` maps `session.createdAt` from the web `/get-session` payload into
`sessionCreatedAt`, including cached sessions.

`PlatformPermissionGuard` checks the age after staff authorization and before the
step-up check:

- a session without a usable creation timestamp returns 401
  `PLATFORM_SESSION_INVALID`;
- a session older than `PLATFORM_SESSION_MAX_AGE_SECONDS` returns 401
  `PLATFORM_SESSION_EXPIRED`;
- the message asks the staff member to sign in again.

The default limit is 43,200 seconds (12 hours). The range is 300 seconds to
2,592,000 seconds (30 days), configurable with
`PLATFORM_SESSION_MAX_AGE_SECONDS`.

The check applies only to platform routes. Ordinary user and Wiki activity keeps
the existing 30-day Better Auth session; privileged Wiki actions keep their
step-up requirement. The check runs after `assertStaffAccess` or
`assertPermission`, so a non-staff caller still receives the normal 403 rather
than learning that the session is old.

## Tests

`apps/api/test/platform.e2e-spec.ts` adds a test with a 13-hour-old session:

- the stale session gets 401 `PLATFORM_SESSION_EXPIRED`;
- the same administrator with a current session gets 200.

The test guard supports `x-test-session-created-at` so the age can be controlled
without waiting. Existing platform, feedback, MFA, and step-up suites set a
current session timestamp. `apps/api/test/session-cache.e2e-spec.ts` asserts that
`sessionCreatedAt` is mapped from the web session payload.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 44 tests.
- API tests: 16 suites / 95 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 49 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean.

## Residual gaps

- The web cookie and Better Auth session still last 30 days. Only platform API
  routes reject an old session; the web account pages remain signed in.
- A rejected staff member must sign in again manually; there is no automatic
  refresh or warning before the limit.
- Age uses the API server clock and the timestamp returned by the web auth
  process. Large clock skew could shorten or extend the window.
- The limit is a local default and has not been approved as a production policy.
- There is no audit event when a platform request is rejected for session age.
- No independent security review has validated the control.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand platform
```

## Files

- `packages/contracts/src/index.ts`
- `apps/api/src/auth/auth.types.ts`
- `apps/api/src/auth/session.guard.ts`
- `apps/api/src/platform/platform-permission.guard.ts`
- `apps/api/test/platform.e2e-spec.ts`
- `apps/api/test/feedback.e2e-spec.ts`
- `apps/api/test/mfa.e2e-spec.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `apps/api/test/session-cache.e2e-spec.ts`
- `.env.example`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/adr/0013-production-hardening.md`
- `docs/handover/CONFIGURATION.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_PLATFORM_SESSION_AGE.md`
