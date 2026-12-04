# Domain verification or TLS failure

Use when a custom domain does not verify or its certificate is not active.

## Triage

1. Check DNS: the hostname must resolve as expected and match the verification
   challenge.
2. Check the domain record in the tenant detail page: verification status, TLS
   status, and primary flag.
3. Confirm the hostname is lowercase, valid, and not already claimed by another
   tenant.
4. Check whether the Wiki is active; suspended or archived tenants do not serve
   public hosts.

## Verify

- Re-run the domain verification action from tenant settings.
- If verification remains `pending`, inspect the DNS TXT/CNAME record and TTL.
- TLS issuance and certificate automation are **not implemented** in this
  repository. Escalate to the hosting/provider operator; do not claim automated
  issuance.

## Recover

- Mark the domain failed only after recording the provider evidence.
- Remove and re-add the domain only if the challenge is stale.
- Verify the public hostname and the canonical portal path after the fix.

## Follow-up

- Record the provider incident, affected hostnames, and customer communication.
- Review the custom-domain runbook and automation gaps.
