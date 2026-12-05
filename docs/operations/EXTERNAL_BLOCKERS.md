# External Launch Blockers (owner actions)

- Date: 2026-12-04
- Status: open
- Purpose: list what cannot be completed in the local repository and what
  evidence will close each item

These items need infrastructure, accounts, money, or a third party. They must not
be marked done based on local code. Each has an explicit acceptance test.

## 1. Managed backups, RPO/RTO, and a production restore drill

**Needed:** a managed PostgreSQL provider or a scheduled backup job, encrypted
off-site storage with retention lock, and an owner-approved RPO/RTO.

**Why local code is not enough:** `db:backup` proves the dump format works, not
that a schedule runs, that artifacts survive credential theft, or that a
production-sized restore meets a target.

**Closes when:**

- the schedule runs and alerts on failure;
- the owner signs the RPO/RTO in `docs/operations/BACKUP_POLICY.md`;
- a restore into a disposable production-sized database meets the RTO and passes
  count and audit-chain checks.

## 2. Object storage, CDN, and media antivirus

**Needed:** versioned object storage, signed or controlled delivery, lifecycle
rules, and malware scanning on upload.

**Why local code is not enough:** media is on the local filesystem and is not
included in database backups. The current scanner is a signature heuristic, not
an antivirus engine.

**Closes when:**

- uploads go to object storage with versioning and lifecycle rules;
- a real scanner (for example ClamAV) rejects test malware and records a
  quarantine path;
- restore and deletion procedures for media are tested.

## 3. Verified email sender

**Needed:** a verified Resend domain, SPF/DKIM/DMARC, bounce handling, and a
tested production sender.

**Why local code is not enough:** local delivery uses a development outbox; no
live sender has been verified.

**Closes when:** a verification and recovery email arrives at an external inbox,
headers pass DMARC alignment, and bounces are observed and handled.

## 4. TLS automation and DNS ownership

**Needed:** automated certificate issuance and renewal, DNS records for the
portal and custom domains, and monitoring for expiry.

**Closes when:** a staging host serves valid TLS, renewal is exercised without
downtime, and an expiry alert fires in a drill.

## 5. Staging environment and production-like data

**Needed:** a staging deployment with production-like database size and traffic,
separate credentials, and no production data copied without controls.

**Why local code is not enough:** loopback load tests and an empty test database
do not exercise network latency, TLS, multiple instances, or realistic data.

**Closes when:** the full quality suite and a realistic load test run against
staging, and results are recorded with approved thresholds.

## 6. Alerting, paging, and on-call ownership

**Needed:** a Prometheus-compatible scrape target, a paging provider, named
responders, and a status communication channel.

**Why local code is not enough:** `deploy/observability/alerts.yml` defines rules
but nothing evaluates or routes them.

**Closes when:** a synthetic failure pages the primary responder, the runbook is
followed, and the incident review is recorded.

## 7. Independent security review and manual accessibility audit

**Needed:** an external penetration test and a manual audit with keyboard, screen
reader, zoom, and forced-colour testing.

**Why local code is not enough:** the Stage 11 review is internal, and automated
axe checks cannot replace assistive-technology testing.

**Closes when:** reports are received, critical/high findings are fixed or
accepted in writing, and the accessibility audit in `docs/ACCESSIBILITY_AUDIT.md`
is completed on the target environment.

## 8. Feedback retention approval and CSP report triage

**Needed:** the owner confirms the 180-day default (or sets another period) and a
scheduler runs `db:prune-feedback`. The local `/api/csp-report` endpoint accepts
legacy and Reporting API payloads, enforces a byte limit, redacts URLs,
rate-limits clients, and writes structured JSON logs. Durable collection,
aggregation, and alert routing still need a deployed log pipeline.

**Why local code is not enough:** the prune script exists but nothing schedules
it. CSP reports reach stdout only; they are not stored, grouped, or alerted on.

**Closes when:** the prune job runs on schedule with an alert on failure, the
retention period is recorded, CSP logs are retained in the production log
pipeline with alerts, and violations from staging are reviewed.

## 9. PostgreSQL RLS

**Needed:** a production policy review of `docs/security/RLS_DESIGN.md` against
the managed database and real data, a managed restore drill, and a future
worker/system role when the worker gains tenant queries.

**Why local code is not enough:** local enforcement is complete, including
forced policies, a non-owner runtime role, app-role suites, a restore drill, and
an exhaustive table inventory guard. The remaining risk is a policy that is too
permissive or a managed environment that differs from local PostgreSQL.

**Closes when:** the policies are reviewed against the managed database using
`docs/operations/PRODUCTION_RLS_REVIEW.md`, a production restore drill passes
with approved RPO/RTO, and the owner confirms the runtime role split and residual
risk.

## 10. Production secret manager and rotation

**Needed:** an approved secret manager, named rotation owner, and a rehearsed
rotation for database credentials, Better Auth secret, cursor HMAC secret,
metrics token, and mail/OIDC secrets.

**Why local code is not enough:** `.env` files and compose variables are local
development aids. The repo has no production secret store, no rotation automation,
and no recorded owner.

**Closes when:** secrets live in the manager, least-privilege access is granted,
the rotation in `docs/operations/SECRET_ROTATION.md` is rehearsed in staging,
and the old values are revoked.

## Owner decision sheet

| Item | Decision | Owner | Date |
|---|---|---|---|
| RPO / RTO | pending | | |
| Backup provider | pending | | |
| Object storage provider | pending | | |
| Antivirus engine | pending | | |
| Email domain and sender | pending | | |
| Staging host and DNS | pending | | |
| Paging provider and on-call names | pending | | |
| Security review vendor | pending | | |
| Accessibility auditor | pending | | |
| Feedback retention period | pending | | |
| RLS rollout approval | pending | | |
| Secret manager / rotation owner | pending | | |
