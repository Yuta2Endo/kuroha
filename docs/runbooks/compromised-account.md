# Compromised account

Use for a suspicious session, stolen credential, or compromised platform-staff
account.

## Contain

1. Revoke active sessions from the account UI or the session store.
2. If the account is platform staff, suspend or revoke `platform_staff` access
   through the platform access-review page or the bootstrap CLI with `--force`
   only when the last-admin guard must be bypassed.
3. Revoke any active support-access grants held by the account.
4. If the account owns tenants, assign a temporary owner/admin through the
   tenant membership flow and notify the tenant.
5. Preserve audit events; do not edit or delete them.

## Investigate

- Review `/platform/audit` for the actor, sessions, support access, and tenant
  lifecycle events.
- Check `auth_events`, session rows, and email-change or recovery activity.
- Verify the audit chain at `/api/v1/platform/audit/verification`.
- Identify whether credentials or cookies leaked and rotate related secrets.

## Recover

- Require a password reset and email re-verification for the account.
- Re-grant platform access only after owner approval and, where available, MFA.
- Record the incident, affected tenants, and notification decisions.

## Follow-up

MFA and step-up authentication for platform staff remain required before
production use.
