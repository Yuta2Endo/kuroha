# Restore Drill Report (template)

- Date (UTC):
- Operator:
- Owner sign-off:

## Source
- Environment: staging/prod
- Database/provider:
- Source point-in-time / backup id:
- Source DB identifier (no secrets):

## Restore target
- Isolated restore target (new DB/instance):
- Restore method: PITR / snapshot / pg_restore
- Start time (UTC):
- End time (UTC):

## Validation
- Migrations count matches:
- Wiki/user counts match (if applicable):
- `audit_verify_chain()` valid:
- Read-only app smoke:
- Media metadata/read smoke:
- Tenant isolation negative check:

## Metrics
- RPO target / actual:
- RTO target / actual:

## Result
- PASS / FAIL
- Notes:
- Follow-up actions:
