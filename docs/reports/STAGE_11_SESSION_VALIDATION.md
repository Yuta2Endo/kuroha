# Stage 11 follow-up: API session validation cache and revocation

## Outcome

The API no longer calls the web authentication service on every authenticated
request. Validated sessions are cached in the API process for a short TTL, and
a cached entry is only served after the shared better-auth session row is
checked for revocation or expiry.

This is a bounded local improvement, not an instant-revocation claim. The cache
is per API process, so each instance keeps its own copy. Revocation and session
expiry are checked against the shared database before use, while profile fields
may be up to one TTL old.

## Behaviour

Request flow in `apps/api/src/auth/session.guard.ts`:

1. No cookie: `UNAUTHENTICATED`.
2. Look up the cache by a SHA-256 hash of the cookie. Raw cookies are never
   stored.
3. If an entry exists:
   - `SessionRevocationService.isActive(sessionId)` queries
     `select 1 from "session" where id = $1 and "expiresAt" > now()`;
   - a database error fails closed with `AUTH_UNAVAILABLE`;
   - a missing or expired session clears the entry and returns
     `UNAUTHENTICATED`;
   - a fresh entry is served without a web call;
   - a stale entry is revalidated through better-auth.
4. If no entry exists, the guard validates through the web app and caches the
   result.
5. If the web app is unavailable while a stale entry is still inside the stale
   grace window and the database says the session is active, the cached entry
   is served. Beyond that window the request fails with `AUTH_UNAVAILABLE`.

The cache entry expires at the earlier of its cache lifetime and the session's
own `expiresAt`.

## Configuration

| Variable | Default | Range | Meaning |
|---|---|---|---|
| `AUTH_SESSION_CACHE_TTL_SECONDS` | 30 | 0-300 | Fresh cache lifetime. `0` disables hits and validates through the web app on every request. |
| `AUTH_SESSION_STALE_GRACE_SECONDS` | 300 | 0-900 | Extra time a stale entry may be served while the web auth service is unavailable. |
| `AUTH_SESSION_CACHE_MAX_ENTRIES` | 2000 | 100-10000 | Per-process cache bound. Oldest entries are evicted first. |

The variables are validated in `packages/contracts/src/index.ts` and documented
in `.env.example`.

## Files

- `apps/api/src/auth/session-cache.service.ts` - bounded TTL cache, SHA-256
  cookie keys, insertion-order eviction, expiry pruning.
- `apps/api/src/auth/session-revocation.service.ts` - shared-session active
  check.
- `apps/api/src/auth/session.guard.ts` - cache, revocation, revalidation, and
  outage grace flow.
- `apps/api/src/auth/auth.module.ts` - provides and exports the cache and
  revocation services.
- `apps/api/src/step-up/step-up.module.ts` - imports `AuthModule` so
  `StepUpController` can instantiate `SessionGuard`.
- `packages/contracts/src/index.ts` and `packages/contracts/src/index.test.ts` -
  environment schema and defaults.
- `apps/api/test/session-cache.e2e-spec.ts` - cache and revocation coverage.
- `.env.example` - configuration documentation.

## Verification

| Check | Result |
|---|---|
| `pnpm format` | clean |
| `pnpm lint` | clean except the known Next.js pages-directory warning |
| `pnpm typecheck` | 7/7 packages |
| `pnpm test` | 6 files / 24 tests |
| `pnpm test:api` | 14 suites / 66 tests |
| `pnpm build` | 46 Next.js routes; API and worker compile |
| `pnpm test:e2e` | 41 passed, 1 skipped |
| `pnpm security:secrets` | pending at report time; run before commit |

Session-cache tests cover:

- one web validation followed by a cache hit;
- revalidation after the TTL;
- a revoked cached session returning `UNAUTHENTICATED` and clearing the entry;
- web outage inside the grace window serving the cached session;
- web outage beyond the grace window returning `AUTH_UNAVAILABLE`;
- a database revocation-check failure returning `AUTH_UNAVAILABLE`;
- a missing cookie rejected without a web call;
- a malformed better-auth payload rejected;
- bounded cache eviction.

## Residual limits

- The cache is **per API process**. Multiple instances do not share entries, so
  revocation timing and cache coherence still need a staged multi-instance
  test.
- Profile fields (display name, locale, preferences) may lag behind a profile
  update for up to the cache TTL. Session revocation and expiry do not.
- A web auth outage can serve recently validated sessions for up to the stale
  grace window. This is deliberate and bounded, not a general offline mode.
- The shared session table is an identity table outside row-level security.
  The API runtime role has access to it for this check.
- Production still needs a real deployment test of the configured TTL, grace,
  and cache bound under load.

## Reproduce

```bash
pnpm test:api -- session-cache
pnpm test
pnpm build
pnpm test:e2e
```

## Supersedes

This report closes the local part of the session-validation gap recorded in
`docs/handover/SECURITY.md` and `docs/security/STAGE_11_SECURITY_REVIEW.md`.
