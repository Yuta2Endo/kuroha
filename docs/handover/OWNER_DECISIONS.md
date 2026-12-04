# Owner Decisions

These decisions cannot be made by an implementation agent. Each blocks part of
launch readiness. Record the choice, date, and owner in the table at the end.

## D1. RPO and RTO

- Options: 24h/4h (proposal), 1h/2h, 5min/1h with managed PITR.
- Impact: drives database provider, backup cost, and drill frequency.
- Recommendation: managed PITR with RPO <= 5 minutes and RTO <= 1 hour if the
  budget allows; otherwise approve 24h/4h explicitly.

## D2. Database provider and topology

- Options: managed PostgreSQL with HA and PITR; self-managed with replicas.
- Requirements: PostgreSQL 18, private networking, TLS, automated backups,
  connection pooling, non-owner application role.
- Impact: cost, operational load, restore confidence.

## D3. Media storage

- Options: S3-compatible object storage + CDN; provider blob storage; shared
  block volume (interim only).
- Requirements: versioning, lifecycle rules, signed or controlled delivery,
  malware scanning before availability.
- Impact: requires a storage adapter in the API and web delivery route.

## D4. Antivirus

- Options: managed scanning service; ClamAV sidecar; scanner API.
- Requirement: scan before a file becomes retrievable; quarantine failures.
- Impact: upload latency, cost, incident procedure.

## D5. Email sender

- Options: Resend with a verified domain; another transactional provider.
- Requirements: SPF, DKIM, DMARC, bounce/complaint handling, production sender.
- Impact: verification and recovery depend on it.

## D6. Domains and TLS

- Decision: apex `kuroha.org`, `www` redirect, `api.kuroha.org`, wildcard
  `*.kuroha.org`, and the process for custom domains.
- Requirements: automated issuance/renewal, expiry monitoring, custom-domain
  verification integrated with certificate automation.
- Impact: without a wildcard, Wiki subdomains cannot serve TLS.

## D7. Staging environment

- Options: separate cloud account/project; shared cluster with isolated namespace.
- Requirements: production-like topology, synthetic data, access control,
  separate secrets and database.
- Impact: pentest, load tests, and release rehearsal all depend on it.

## D8. Alerting and on-call

- Decision: paging provider, escalation policy, ownership, and response hours.
- Requirements: routes for API down, readiness, 5xx, latency, memory, backup
  failure, audit-chain failure, certificate expiry.
- Impact: alerts exist but currently reach no one.

## D9. Feedback and audit retention

- Decision: feedback retention period (default 180 days) and audit retention.
- Requirements: scheduled jobs, deletion evidence, legal review.
- Impact: privacy compliance and storage growth.

## D10. Security review and accessibility audit

- Decision: vendor, timing, budget, and remediation window.
- Requirements: staging access, test accounts, rules of engagement, retest.
- Impact: launch gate cannot close without it.

## D11. Passkeys and step-up

- Decision: whether passkeys are required for privileged accounts and whether a
  separate step-up challenge is needed before launch.
- Status: passkeys are implemented locally for registration, passwordless
  sign-in, and step-up confirmation. A step-up challenge using the password, a
  fresh TOTP code, or a passkey assertion gates privileged mutations; the grant
  is still session-wide rather than action-bound.
- Impact: phishing resistance for privileged accounts; phishing-resistant
  passkey step-up is available, but password and TOTP remain phishable.

## D12. RLS rollout

- Decision: enable RLS before launch or accept documented residual risk.
- Requirements: non-owner role, request-scoped context, staged table rollout,
  cross-tenant tests with RLS on.
- Impact: defense in depth against authorization mistakes.

## Decision record

| ID | Decision | Choice | Owner | Date | Notes |
|---|---|---|---|---|---|
| D1 | RPO/RTO | pending | | | |
| D2 | Database provider | pending | | | |
| D3 | Media storage | pending | | | |
| D4 | Antivirus | pending | | | |
| D5 | Email sender | pending | | | |
| D6 | Domains/TLS | pending | | | |
| D7 | Staging | pending | | | |
| D8 | Alerting/on-call | pending | | | |
| D9 | Retention | pending | | | |
| D10 | Security/a11y review | pending | | | |
| D11 | Passkeys and step-up | pending | | | |
| D12 | RLS rollout | pending | | | |
