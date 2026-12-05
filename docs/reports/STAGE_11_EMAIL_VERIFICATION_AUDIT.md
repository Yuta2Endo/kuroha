# Stage 11: Email Verification Auditing

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: security history and audit category for completed email verification

## Why

Security history recorded password and credential changes, second-factor changes,
and sign-ins, but not the moment an address was verified. A person reviewing the
account could not tell when the address became trustworthy, and an operator
investigating an account takeover could not see whether the attacker had verified
a new address.

## Design

Better Auth exposes `emailVerification.afterEmailVerification`. The hook now
writes an append-only `auth.email_verified` event through the same best-effort
wrapper as the password-reset hook: a failed audit write is logged without
credential material and never fails the verification.

The event carries the account id and empty metadata. It deliberately does not
record the address, the verification token, the IP address, or the user agent,
matching the existing auth audit fields. The hook also runs through
`afterAuthAudit`, which is safe because step-up revocation only matches credential
and factor actions.

`SECURITY_EVENT_CATEGORIES` gains `email`, mapped in the API to
`auth.email_verified`. The account filter and the event description name it
"Email verification" and "Email verified".

## Tests

- `apps/web/lib/auth-audit.test.ts` covers the resolver shape and the null case,
  the writer call, and the swallowed writer failure with its log fields.
- `apps/api/test/security-events.e2e-spec.ts` seeds an email event, adds the
  `email` category expectation, and raises the `all` total from eight to nine.
- `apps/web/lib/security-event-description.test.ts` checks the label.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 13 files / 88 tests.
- API tests: 16 suites / 104 tests (the intentional 503 log comes from the mocked
  outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 67 passed, 1 skipped of 68; the skip is the pre-existing desktop
  mobile-menu test.
- Secret scan: clean, 495 tracked files.

## Residual gaps

- Only completed verifications are recorded. Failed, expired, and re-sent
  verification attempts are not audited, and Better Auth does not expose a hook
  for all of them.
- The event has no address or delivery channel, matching the privacy decision for
  the rest of the auth audit.
- There is no independent review of the audit taxonomy.

## Reproduce

```powershell
pnpm exec vitest run apps/web/lib/auth-audit.test.ts apps/web/lib/security-event-description.test.ts
pnpm --filter @kuroha/api exec jest --runInBand security-events
```

## Files

- `packages/contracts/src/index.ts`
- `apps/api/src/auth/security-events.service.ts`
- `apps/api/test/security-events.e2e-spec.ts`
- `apps/web/lib/auth-audit.ts`
- `apps/web/lib/auth-audit.test.ts`
- `apps/web/lib/auth.ts`
- `apps/web/lib/security-event-description.ts`
- `apps/web/lib/security-event-description.test.ts`
- `apps/web/components/auth/security-history.tsx`
- `docs/06_API_CONTRACT.md`
- `docs/RELEASE_READINESS.md`
- `docs/adr/0013-production-hardening.md`
- `docs/handover/SECURITY.md`
- `docs/reports/STAGE_11_EMAIL_VERIFICATION_AUDIT.md`
