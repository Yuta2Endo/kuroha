# Stage 11: Failed Sign-In Audit (safe default)

- Date: 2026-12-05
- Status: implemented locally; not deployed
- Scope: record privacy-safe failed sign-in events for known accounts

## Decision (safe default)

The owner asked to proceed with a safe default. This increment applies the most
conservative option that fits the existing audit model:

- record only when the attempt can be attributed to an existing user id;
- never record unknown-account attempts (no email stored, no account-enumeration row);
- store only coarse metadata: `method` and `reason`;
- never store passwords, OTP/TOTP codes, backup codes, reset tokens, emails,
  IP addresses, user agents, or raw provider errors;
- write is best-effort and never blocks the auth response;
- rely on existing Better Auth rate limits; no new write-amplification path.

## Behavior

- `auth.sign_in_failed` is added to the web auth audit action set.
- `resolveSignInFailureAudit` records failures for sign-in paths
  (`/sign-in/email`, `/passkey/verify-authentication`, `/two-factor/verify-totp`,
  `/two-factor/verify-backup-code`, OIDC callback) only when a user id is known.
- For failed password sign-in, the web hook resolves the account by normalized
  email with a single lookup and passes only the user id to the audit resolver.
  If the account does not exist or the lookup fails, nothing is recorded.
- Two-factor challenge redirects (`twoFactorRedirect`) are not treated as failures.
- Security history category `sign-in` includes `auth.sign_in_failed`.
- The account security history labels failures as
  `Sign-in failed (<method>, <reason>)`.

## Residual gaps

- Failed sign-ins for unknown emails are intentionally not recorded.
- Passkey/OIDC failures are recorded only when a user id is already available to
  the hook; anonymous failures are not attributed.
- No retention/prune policy is defined specifically for auth audit rows; this
  still needs owner approval (existing external blocker).
- No aggregation/alerting for brute-force patterns beyond existing rate limits.
- No independent privacy/security review.

## Files

- `apps/web/lib/auth-audit.ts`
- `apps/web/lib/auth-audit.test.ts`
- `apps/web/lib/auth.ts`
- `apps/web/lib/security-event-description.ts`
- `apps/web/lib/security-event-description.test.ts`
- `apps/api/src/auth/security-events.service.ts`
- `docs/reports/STAGE_11_FAILED_SIGN_IN_AUDIT.md`
