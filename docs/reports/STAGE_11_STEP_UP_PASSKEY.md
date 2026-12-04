# Stage 11: Passkey Step-Up Assertion

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: WebAuthn passkey confirmation for privileged mutations

## Why

Step-up previously accepted only the account password or a TOTP code. Both can be
phished: a user tricked into entering a password or live code on an
attacker-controlled page can re-elevate a stolen session. Passkeys are bound to
the RP ID and browser origin, so a successful assertion cannot be replayed
against a different site.

The passkey step-up residual was recorded in ADR 0013, the Stage 11 security
review, and the TOTP report. This increment closes the local implementation gap.

## Design

The API owns WebAuthn verification. It does not forward the assertion to Better
Auth's `/passkey/verify-authentication` endpoint because that endpoint creates a
new session and rotates the session cookie, which would break the step-up grant
and session binding.

### Options

`POST /api/v1/auth/step-up/passkey/options`:

1. Deletes expired challenges.
2. Loads the authenticated user's passkeys from the `passkey` table.
3. Returns 400 `STEP_UP_PASSKEY_UNAVAILABLE` if none exist.
4. Calls `generateAuthenticationOptions` from `@simplewebauthn/server` with the
   configured RP ID, the user's credential IDs, `userVerification: 'required'`,
   and a 60-second browser timeout.
5. Stores the challenge in `step_up_passkey_challenges`, one row per session,
   expiring after five minutes.

### Verification

`POST /api/v1/auth/step-up/passkey/verify` with `{response}`:

1. Applies the existing per-user step-up rate limit.
2. Atomically deletes and returns the unexpired challenge for the authenticated
   user and session. A missing or expired challenge returns 400
   `STEP_UP_PASSKEY_CHALLENGE_INVALID`.
3. Looks up the credential by both `userId` and `credentialID`, so another
   account's passkey is rejected before signature verification with 401
   `STEP_UP_PASSKEY_INVALID`.
4. Calls `verifyAuthenticationResponse` with the exact expected challenge,
   origin, RP ID, the stored public key, and `requireUserVerification: true`.
5. Requires both `verified` and `authenticationInfo.userVerified`, and checks the
   returned credential ID matches the stored row.
6. In one transaction, updates the signature counter and writes the step-up
   grant plus `auth.step_up` audit event with `{"method":"passkey"}`.

The challenge is consumed before verification, so a failed or malformed assertion
cannot be retried against the same challenge. The browser assertion, public key,
and signature are never logged.

### Storage and RLS

Migration `022_step_up_passkey.sql` creates
`step_up_passkey_challenges` with a unique `session_id`, an expiry index, a
foreign key to `user`, and conditional grants for `kuroha_app`. It is an
identity/session table outside tenant RLS, matching the existing `passkey` table.
No tenant data is read or written.

## Web behavior

Account settings now offers three confirmation methods: password, authenticator
code, and passkey. Selecting **Passkey** shows a short explanation and a
**Confirm with a passkey** button. The browser calls
`navigator.credentials.get` through `startAuthentication` from
`@simplewebauthn/browser`, then posts the assertion to the API.

Handled states:

- browser without WebAuthn support;
- user cancellation (`NotAllowedError`);
- no registered passkey;
- expired challenge;
- invalid assertion;
- successful grant.

The existing password and TOTP flows and the **Lock now** revocation are
unchanged.

## Configuration

The API reads optional `PASSKEY_RP_ID` and `PASSKEY_ORIGIN`; both default to the
hostname and origin of `WEB_ORIGIN`. They must match the web app's WebAuthn
configuration. The web app already had its own `PASSKEY_RP_ID` and
`PASSKEY_ORIGIN` settings.

## Tests

`apps/api/test/step-up.e2e-spec.ts` adds five API cases:

1. Options fail with 400 `STEP_UP_PASSKEY_UNAVAILABLE` when no passkey exists.
2. Options return a challenge, RP ID, required user verification, and the
   registered credential; the challenge row is stored for the session.
3. Verification fails with 400 `STEP_UP_PASSKEY_CHALLENGE_INVALID` when the
   challenge is missing or expired.
4. A malformed assertion returns 401 `STEP_UP_PASSKEY_INVALID`, consumes the
   challenge, and writes no step-up audit event.
5. A passkey registered to another account returns 401
   `STEP_UP_PASSKEY_INVALID`.

`apps/web/e2e/passkey.spec.ts` now exercises the complete browser flow with a
Chromium virtual authenticator: register a user, add a passkey, select
**Passkey**, confirm, and see the unlock notice. The test still signs out and
signs back in with the same passkey. It runs on desktop and mobile Chromium.

The happy-path signature verification is covered by Playwright; API tests cover
the negative paths and challenge handling.

## Gates

- Formatting: clean.
- Lint: clean except the known Next.js `Pages directory cannot be found` warning.
- Typecheck: 7/7 packages.
- Unit tests: 8 files / 36 tests.
- API tests: 16 suites / 89 tests (the intentional 503 log comes from the mocked
  TOTP outage test).
- Build: web, API, and worker compile; 47 web routes.
- E2E: 45 passed, 1 skipped (desktop and mobile Chromium).
- Secret scan: clean.

## Residual gaps

- The step-up grant remains session-wide, not bound to the specific privileged
  mutation. A passkey confirmation unlocks every protected action for its TTL.
- Password and TOTP remain phishable; only the passkey method is
  phishing-resistant.
- The challenge table has no scheduled cleanup job. Expired rows are deleted when
  options are requested, but unused rows can remain until then.
- There is no attestation policy, no hardware-key test, and no passkey-only
  recovery flow.
- The API and web RP ID/origin settings must be kept consistent; a mismatch
  produces failed assertions rather than a clear deployment-time error.
- Multi-instance behaviour inherits the existing session and grant design and has
  not been load-tested.
- No independent security review has validated the WebAuthn configuration.

## Reproduce

```powershell
pnpm --filter @kuroha/api exec jest --runInBand step-up
pnpm exec playwright test apps/web/e2e/passkey.spec.ts
```

## Files

- `apps/api/db/migrations/022_step_up_passkey.sql`
- `apps/api/src/step-up/step-up-passkey.dto.ts`
- `apps/api/src/step-up/step-up.controller.ts`
- `apps/api/src/step-up/step-up.service.ts`
- `apps/api/test/step-up.e2e-spec.ts`
- `apps/web/components/auth/step-up-settings.tsx`
- `apps/web/lib/step-up-api.ts`
- `apps/web/e2e/passkey.spec.ts`
- `packages/contracts/src/index.ts`
- `.env.example`
- `docs/06_API_CONTRACT.md`
- `docs/adr/0013-production-hardening.md`
- `docs/handover/ACCEPTANCE_CHECKLIST.md`
- `docs/handover/CONFIGURATION.md`
- `docs/handover/OWNER_DECISIONS.md`
- `docs/handover/SECURITY.md`
- `docs/security/STAGE_11_SECURITY_REVIEW.md`
- `docs/RELEASE_READINESS.md`
- `docs/BETA_PROGRAM.md`
- `docs/reports/STAGE_11_PASSKEYS.md`
- `docs/reports/STAGE_11_STEP_UP.md`
- `docs/reports/STAGE_11_STEP_UP_TOTP.md`
- `docs/reports/STAGE_11_BLOCKER_CLOSURE.md`
- `docs/reports/STAGE_11_STEP_UP_PASSKEY.md`
- `README.md`
