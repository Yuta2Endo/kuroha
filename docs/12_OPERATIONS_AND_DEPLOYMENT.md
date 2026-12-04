# 12 — Operations, Environments, and Deployment

## 1. Environments

- Local development
- CI/test
- Preview/staging
- Production

Each environment has isolated credentials, databases, storage buckets, domains, and observability destinations. Production secrets must never be copied into local or preview environments.

## 2. CI pipeline

Minimum pipeline:
1. install from lockfile;
2. formatting/lint;
3. typecheck;
4. unit tests;
5. API/integration tests with ephemeral dependencies;
6. tenant-isolation/security tests;
7. migration validation;
8. production build;
9. dependency and secret scanning;
10. container scan;
11. end-to-end smoke tests in preview/staging.

A failed required check blocks release.

## 3. Deployment

- Build immutable artifacts tied to commit SHA.
- Use reviewed deployment approvals for production.
- Run additive migrations with expand/contract.
- Verify health checks and critical user journeys.
- Keep previous application artifact available for rollback.
- Database rollback is not assumed to be safe; use restore/forward-fix plans.
- Do not run destructive migrations automatically.

## 4. Backups and recovery

- Automated database backups and point-in-time recovery where supported.
- Object storage versioning or equivalent recovery.
- Encrypted backups with separate access controls.
- Document RPO/RTO only after owner approves targets.
- Perform scheduled restore drills and record evidence.
- Backup success is not proven until restore is tested.

## 5. Observability

- Structured JSON logs with correlation IDs.
- Metrics for API latency/errors, queue depth, DB pool, cache, search, uploads, tenant lifecycle.
- Distributed traces across web/API/worker boundaries.
- Alerts for availability, error spikes, queue backlog, failed backups, certificate/domain failures, suspicious authorization denials.
- Redact credentials, tokens, article private content, and sensitive personal data.

## 6. Capacity planning

Load test realistic mixes: portal browse, Wiki reads, article search, edits, media uploads, indexing, moderation. Establish capacity thresholds from test results. Scale stateless app instances horizontally; scale DB/search/storage independently when measurements justify it.

## 7. Operational runbooks

Required runbooks:
- database restore;
- object restore;
- compromised account;
- leaked secret/key rotation;
- tenant suspension;
- domain verification/certificate failure;
- search indexing backlog/rebuild;
- queue poison message;
- incident communication;
- rollback and forward-fix.

## 8. Stage 09 platform operations note

Bootstrap the first platform administrator with
`pnpm --filter @kuroha/api platform:grant <email> platform_admin`. The CLI writes
`platform.staff_granted` to the audit chain and refuses to remove the last active
administrator unless `--force` is explicit.

Verify the audit chain after privileged changes with
`GET /api/v1/platform/audit/verification` or the platform audit page. A broken
chain is an incident: stop privileged changes, preserve the database, and
investigate before continuing. Support access is time-boxed and read-only;
break-glass requires a reason, is capped at 60 minutes, and notifies other
platform administrators. MFA for platform staff is still required before
production use.

## 9. Stage 10 operations note

Implemented local operations:

- structured JSON request logs with request IDs and route patterns;
- Prometheus metrics at `/api/v1/metrics`, protected by `METRICS_TOKEN` when set;
- liveness at `/api/v1/health` and database readiness at
  `/api/v1/health/ready`;
- backup, guarded restore, and restore-drill scripts:
  `db:backup`, `db:restore`, `db:drill`;
- reproducible load testing with `pnpm load:test`;
- CI dependency audit and secret scan;
- runbooks under `docs/runbooks/` and a release-readiness checklist in
  `docs/RELEASE_READINESS.md`.

Production still requires a staging environment, managed backups with approved
RPO/RTO, alerting, on-call ownership, MFA, RLS, object storage, antivirus, and
TLS automation. The local load-test numbers are not production capacity.

