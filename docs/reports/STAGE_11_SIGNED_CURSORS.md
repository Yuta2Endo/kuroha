# Stage 11: Signed Pagination Cursors

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: security-history and platform-audit cursor integrity

## Why

Both paginated audit views bound a cursor to the caller and the active filters,
but the cursor itself was only base64url JSON-ish text. A client could decode it,
change the timestamp or event id, and present it again. The filter fingerprint
stopped a cursor from crossing users or filters, so this could not read another
tenant's data, but the server still trusted a page position the client could
write.

## Design

Cursors now carry an HMAC-SHA256 signature over the version, timestamp, id, and
filter fingerprint. Decoding verifies the signature with `timingSafeEqual` before
using any field, so a changed payload is rejected as an invalid cursor rather
than returning a different page.

- `CURSOR_HMAC_SECRET` signs new cursors. Development and test fall back to a
  fixed local secret; production refuses to start without an explicit value.
- `CURSOR_HMAC_SECRET_PREVIOUS` is accepted during verification, so a secret can
  be rotated without invalidating every cursor at once.
- Both `SecurityEventsService` and `PlatformAuditService` inject `API_ENV` and
  resolve the secret list through one shared helper.
- A valid signature over a different filter set still returns the existing
  `*_CURSOR_MISMATCH` error; tampering returns `*_CURSOR_INVALID`.

No database change is needed: cursors are derived from row data and the filter
fingerprint at request time.

## Tests

`apps/api/test/cursor-signature.e2e-spec.ts` covers:

- a signature made with the current secret verifies;
- a changed payload or signature does not verify;
- a signature made with the previous secret verifies during rotation;
- an unrelated secret does not verify;
- secret resolution includes the previous value, falls back outside production,
  and throws in production without a current secret.

The security-history and platform-audit suites additionally take a real cursor,
alter the event id without re-signing, and expect `SECURITY_EVENT_CURSOR_INVALID`
and `AUDIT_CURSOR_INVALID` respectively. The existing filter-mismatch tests
continue to pass, proving signature verification does not weaken filter binding.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 14 files / 90 tests.
- API tests: 17 suites / 112 tests (the intentional 503 log comes from the mocked
  outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 67 passed, 1 skipped of 68; the skip is the pre-existing desktop
  mobile-menu test.
- Secret scan: clean, 500 tracked files.

## Residual gaps

- Cursors do not expire on their own; replay is bounded by the data and filters,
  not by a timestamp in the token.
- Rotation relies on trying each configured secret; the token carries no key id,
  so a later cleanup of the previous secret invalidates the remaining cursors.
- The development fallback secret is a public constant. It is acceptable locally
  because production requires an explicit secret, but it must not be reused.
- There is no independent review of the cursor format or the secret handling.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand cursor-signature security-events platform
```

## Files

- `apps/api/src/common/cursor-signature.ts`
- `apps/api/src/auth/security-events.service.ts`
- `apps/api/src/platform/platform-audit.service.ts`
- `apps/api/test/cursor-signature.e2e-spec.ts`
- `apps/api/test/security-events.e2e-spec.ts`
- `apps/api/test/platform.e2e-spec.ts`
- `packages/contracts/src/index.ts`
- `.env.example`
- `docs/handover/CONFIGURATION.md`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/adr/0013-production-hardening.md`
- `docs/reports/STAGE_11_SIGNED_CURSORS.md`
