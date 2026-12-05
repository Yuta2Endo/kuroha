# Stage 11: Multi-Instance Session Cache Coherence

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: session revocation across independent API cache instances

## Why

Each API process keeps its own in-memory session cache for up to 30 seconds and
may serve a cached session for up to 300 seconds while the web auth service is
unavailable. The guard checks the shared session table on every request before
reusing an entry, so a revocation is meant to be visible immediately on every
instance. That guarantee was documented but never tested.

## Design

The new test builds two independent cache, revocation, and guard sets against one
database. Each set simulates one API process: its own `SessionCacheService`, its
own `SessionGuard`, and a shared `SessionRevocationService` reading the same
`"session"` table.

A user and a session row are inserted directly. The web `/get-session` response is
mocked, so both guards accept the cookie and warm their caches. Deleting the
session row then stands in for a sign-out performed through another instance.
Both guards must reject the next request with 401 and drop their cache entries,
even though both caches were warm a moment earlier.

The second test sets `AUTH_SESSION_CACHE_TTL_SECONDS=0` and makes the web call
fail after both caches are warm. The stale grace window keeps the session alive
while the row exists, but once the row is deleted both instances reject the
request. The grace window cannot override a revocation.

## Tests

`apps/api/test/session-cache.e2e-spec.ts` keeps its ten single-instance guard
tests and adds a second suite:

- the existing tests cover cache hits, cookie forwarding, TTL revalidation,
  revoked rows, outage grace, grace expiry, database failure, missing cookies,
  malformed payloads, and capacity eviction;
- `rejects a session revoked on another instance despite both caches`;
- `does not let the outage grace window override a revocation`.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 14 files / 90 tests.
- API tests: 17 suites / 114 tests (the intentional 503 log comes from the mocked
  outage test); `session-cache.e2e-spec.ts` runs 12 tests.
- Build: web, API, and worker compile; 47 web routes.
- E2E: 67 passed, 1 skipped of 68; the skip is the pre-existing desktop
  mobile-menu test.
- Secret scan: clean, 501 tracked files.

## Residual gaps

- The two instances are separate cache and guard objects inside one test process,
  not two operating-system processes or two hosts.
- The web auth `/get-session` call is mocked; a real web process is not involved.
- There is no multi-region or cross-datacenter test, and no clock-skew test.
- The test does not measure how long a revocation takes to propagate; it proves
  the request-time check, not timing under load.
- There is no independent review of the cache model.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand session-cache
```

## Files

- `apps/api/test/session-cache.e2e-spec.ts`
- `docs/RELEASE_READINESS.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_SESSION_CACHE_COHERENCE.md`
