# Stage 11 Passkeys

- Date: 2026-12-04
- Scope: WebAuthn passkey registration, management, and passwordless sign-in
- Dependency: `@better-auth/passkey` 1.7.29, version-matched to `better-auth`
  1.7.29 (first-party Better Auth plugin)
- Result: implemented and verified locally against a Chromium CDP virtual
  authenticator

## 1. Why

Passkeys were an open production blocker and the remaining phishing-resistant
authentication gap after TOTP. A passkey is bound to the site's registrable
domain and cannot be replayed on another origin, which is stronger than a shared
password or a typed TOTP code.

Adding the plugin was a deliberate dependency decision: the package is published
by the Better Auth project, is version-locked to the installed Better Auth
release, and is the supported implementation rather than a custom WebAuthn
stack.

## 2. Implementation

- Migration `apps/api/db/migrations/014_passkey.sql` adds the `passkey` table
  with a cascade delete from `"user"`, indexes on `userId` and `credentialID`,
  and the fields required by the plugin.
- `apps/web/lib/auth.ts` registers `passkey({ rpID, rpName: 'KUROHA', origin })`.
  `rpID` and `origin` default to `NEXT_PUBLIC_APP_URL` and can be pinned with
  `PASSKEY_RP_ID` and `PASSKEY_ORIGIN`.
- `apps/web/lib/auth-client.ts` registers `passkeyClient()`.
- `apps/web/lib/auth-api.ts` wraps list, add, delete, and passkey sign-in.
- `apps/web/components/auth/passkey-settings.tsx` lists passkeys, adds one with
  an optional label, removes one, and shows a browser-support message.
- The account page renders the passkey card next to TOTP.
- The login page offers "Sign in with a passkey" and falls back to the password
  form if the browser cancels or fails.
- `.env.example` and `docs/handover/CONFIGURATION.md` document the RP settings.

## 3. Security properties and limits

- RP ID and origin are explicit, so a credential cannot be used against a
  different registrable domain.
- Passkey rows belong to a user and are removed with the account.
- Passkey sign-in creates a normal better-auth session with the same cookie
  attributes and origin checks as password sign-in.
- Passkeys do not bypass the server-side `PLATFORM_MFA_REQUIRED` /
  `WIKI_MFA_REQUIRED` checks. A fresh passkey assertion can satisfy the separate
  step-up challenge added in `docs/reports/STAGE_11_STEP_UP_PASSKEY.md`.
- No attestation policy, no passkey-only recovery flow, and no hardware-key
  test are implemented.
- Account recovery still uses email, so an attacker with mailbox control can
  regain access. That is unchanged by passkeys.

## 4. Verification

`apps/web/e2e/passkey.spec.ts` uses a Chromium CDP virtual authenticator:

1. register and verify a new account;
2. add a passkey named `E2E laptop`;
3. confirm the passkey is listed and counted;
4. sign out;
5. sign in with the passkey and land on the account page.

Result: passed on desktop Chromium. The same spec runs in the mobile Chromium
project.

Manual checks and the rest of the suite:

| Command | Result |
|---|---|
| `pnpm format` | clean |
| `pnpm lint` | clean (known Next warning) |
| `pnpm typecheck` | 7/7 projects |
| `pnpm build` | 46 routes; API and worker compile |
| `pnpm test:e2e` | 41 passed, 1 skipped |
| `pnpm security:secrets` | passes |
| `pnpm audit:prod` | high threshold passes; 5 moderate advisories |

## 5. Remaining work

- Decide whether privileged accounts must register a passkey, not only TOTP.
- Bind the step-up grant to the specific mutation; it is currently session-wide.
- Add passkey recovery guidance and a re-registration path after device loss.
- Test with a physical hardware key and at least one platform authenticator.
- Add CSP/report triage and staging verification.

## Reproduce

```bash
pnpm pretest:e2e
pnpm exec playwright test apps/web/e2e/passkey.spec.ts --project=desktop-chromium
```
