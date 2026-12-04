# Rollback and forward fix

Use when a release is unhealthy or a migration has unintended effects.

## Prefer forward fix

- Stop the rollout.
- Disable the risky behavior with a feature flag where possible.
- Ship a small, reviewed fix.
- Keep the previous artifact available.

## Application rollback

1. Identify the last known-good commit and artifact.
2. Confirm the database is compatible with the older application.
3. Roll back stateless web/API/worker processes.
4. Verify `/api/v1/health`, `/api/v1/health/ready`, login, and a public read.
5. Verify the audit chain after any privileged action.

## Database rules

- Do not assume database rollback is safe.
- Migrations should be additive and use expand/contract.
- Destructive migrations require explicit owner approval and a verified backup.
- If data is damaged, restore into a new database and follow the database restore
  runbook.

## Evidence

Record the failing version, rollback version, timestamps, health checks, tenant
impact, and follow-up owner. Do not delete logs or audit rows during rollback.
