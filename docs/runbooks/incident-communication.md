# Incident communication

Use for any incident that affects availability, confidentiality, integrity, or a
tenant's ability to publish.

## Severity

- **SEV-1**: platform-wide outage, confirmed data exposure, or audit-chain break.
- **SEV-2**: major tenant impact, privileged-account compromise, or restore
  required.
- **SEV-3**: limited degradation, single-tenant issue, or workaround available.

## First update

Include:

- what is affected;
- when it started;
- what is known and unknown;
- immediate mitigation;
- next update time.

Do not speculate about cause or blame. Do not include private content, reporter
identity, credentials, or another tenant's data.

## Cadence

- SEV-1: every 30 minutes until mitigated.
- SEV-2: every 60 minutes.
- SEV-3: at meaningful state changes.

## Closeout

- Confirm the fix and monitoring window.
- Record timeline, affected tenants, data impact, and follow-up owners.
- For privileged actions, verify the audit chain and attach the result.
- Publish a post-incident review without secrets or tenant-private data.
