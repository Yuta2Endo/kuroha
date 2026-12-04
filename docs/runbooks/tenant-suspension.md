# Tenant suspension

Use for abuse, security, billing, policy, or an owner request.

## Decide

- Confirm the tenant and the reason code: `abuse`, `security`, `billing`,
  `request`, `policy`, or `other`.
- Write a reason of at least 10 characters. It is stored in the audit trail.
- Check whether the tenant has active support-access grants and whether they
  should be revoked first.

## Suspend

- Use `/platform/tenants/[wikiId]` or
  `POST /api/v1/platform/tenants/{wikiId}/lifecycle` with `action: "suspend"`.
- Verify the tenant status is `suspended`.
- Verify public routes return 404 and host resolution no longer serves the Wiki.
- Confirm the audit event `platform.tenant_suspended` exists.

## Communicate

- Notify the owner through the approved channel and include the reason category,
  what is unavailable, and how to appeal or remediate.
- Do not disclose another tenant's report or reporter identity.

## Restore

- Use `action: "activate"` after the issue is resolved.
- Verify public access, admin access, and audit continuity.
- For archive, use `action: "archive"` and record retention expectations.

## Follow-up

- Review related reports, moderation actions, domains, and support access.
- Record the incident outcome and any legal-hold requirement.
