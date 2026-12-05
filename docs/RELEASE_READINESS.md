# Release Readiness Review

- Date: 2026-12-04
- Scope: local Stage 11 beta readiness
- Decision: **local beta evidence complete; public launch not approved**
- Owner sign-off: pending

This checklist separates what is verified locally from what remains mandatory
before a production release. A checked local item is not a production guarantee.

## Quality and change control

- [x] Formatting, lint, typecheck, unit tests, API integration tests, production
      build, and Playwright pass locally.
- [x] CI runs the same quality gates on Node 26 and PostgreSQL 18.
- [x] Dependency audit blocks moderate/high/critical production vulnerabilities.
- [x] Repository secret scan blocks tracked secret-bearing files and common key
      patterns.
- [x] Dependabot proposes weekly npm and GitHub Actions updates.
- [ ] Branch protection and required-check enforcement are configured on the
      remote. No remote is configured yet.
- [ ] Release approvals and immutable artifact retention are configured.

## Security

- [x] Tenant roles, platform roles, append-only audit, and audit hash-chain
      verification are implemented. Password, passkey, OIDC, authenticator-app,
      and backup-code sign-ins, known-account failed sign-ins (coarse reason,
      no credentials/email), session ends, password changes and resets, email
      verification, and factor changes are audited, and the current account can review and filter
      its `auth.*` history by category and date range from account settings, sees
      the total matching count, and has pagination cursors bound to the active
      filters and signed with a server secret. A step-up confirmation names the
      permission it unlocked.
- [x] Platform audit history shows the total matching count, and its pagination
      cursors are bound to the active filters and signed with a server secret.
      Paging keeps using the applied filters even after the form is edited
      without a new search.
- [x] Support access is time-boxed, read-only, reason-coded, and audited.
- [x] Metrics can be protected with `METRICS_TOKEN`.
- [x] Unsafe API requests with a foreign `Origin` are rejected.
- [x] Production builds send an enforcing nonce-based CSP with a derived API
      origin and no `unsafe-eval`; development keeps report-only.
- [x] `/api/csp-report` accepts legacy and Reporting API payloads, enforces an
      8 KiB byte limit, redacts URL query strings, strips control characters,
      rate-limits clients, and logs structured events. Durable storage and
      alerting remain deployment work.
- [x] Beta feedback is rate-limited and readable only by platform staff with
      `platform:feedback_manage`.
- [x] TOTP two-factor authentication is available to every account and enforced
      server-side for platform staff and privileged Wiki actions. Backup codes can
      be regenerated from account settings with the account password, replacing
      the previous set.
- [x] Passkeys can be registered, removed, and used for passwordless sign-in;
      the WebAuthn RP ID and origin are configurable.
- [x] A separate step-up challenge re-confirms the account with its password, a
      fresh authenticator (TOTP) code, or a passkey assertion before privileged
      platform and Wiki mutations; an active grant can be revoked for the current
      session from account settings, which also discards that session's pending
      passkey challenges, and the confirmation dialog offers only the methods
      configured for the account. A password change or reset, second-factor
      disable, passkey removal, or backup-code regeneration revokes every
      step-up grant and pending passkey challenge for the account. Normal privileged actions open a
      confirmation dialog that requests the exact platform/Wiki permission,
      retries once, and stores a grant for that permission only; unscoped and
      wildcard confirmations are rejected. The permission catalog and labels are
      shared from `@kuroha/contracts`, so the API and web cannot drift. A session
      can hold several passkey challenges at once, each one-time and scoped, so
      concurrent guarded actions do not invalidate each other. The dialog is
      exercised end to end by Playwright projects on desktop and mobile that run
      against a step-up-enabled API, including password, authenticator-code, and
      passkey confirmation, Escape cancellation, and a keyboard focus trap.
- [x] Account settings list active sessions and sign out every other session after
      an inline confirmation that shows how many sessions will end. Revoking one
      session also asks for an inline confirmation. A signed-in account can change
      its password after confirming the current one and optionally sign out other
      sessions.
- [x] API session validation is cached in memory per process for 30 seconds and
      checks the shared session table for revocation before reuse; a validated
      session may serve for up to 300 seconds while the web auth service is
      unavailable. A local test proves two independent API cache instances
      reject a session revoked on the other despite both caches being warm;
      production-scale and regional coherence testing still needs a staged
      environment.
- [x] Platform administration rejects sessions older than 12 hours by default,
      configurable with `PLATFORM_SESSION_MAX_AGE_SECONDS`.
- [x] PostgreSQL row-level security as defense in depth. Forced policies, request,
      public, and scoped platform contexts, and a non-owner runtime role are
      enforced locally and exercised by the full app-role suites. `db:verify-rls`
      also classifies every public table against an explicit inventory, so a new
      table without forced RLS, a policy, or a written exemption fails CI. The
      production policy review remains in the blocker list. See
      `docs/security/RLS_DESIGN.md`.
- [ ] Production secret manager and rotation procedure.
- [ ] Production antivirus for uploaded media.
- [ ] Independent security review and penetration test.

## Data recovery

- [x] Custom-format backup tooling exists.
- [x] Restore is refused unless the target is a disposable restore database.
- [x] A restore drill preserved migration, Wiki, and user counts and a valid audit
      chain.
- [ ] Managed backup schedule, encryption, retention, and off-site copies.
- [ ] Owner-approved RPO/RTO.
- [ ] Production-sized restore drill and measured restore time.

## Observability

- [x] Structured JSON request logs with request IDs and durations.
- [x] Prometheus metrics for request counts, latency histogram, uptime, and
      memory.
- [x] Liveness and database readiness endpoints.
- [x] Prometheus alert rule definitions for API down, readiness, 5xx rate,
      latency, memory, and missing metrics.
- [ ] Dashboards, paging, and on-call ownership.
- [ ] Distributed tracing across web, API, and worker.
- [ ] Queue and worker job metrics (no production queue exists yet).

## Operations

- [x] Incident runbooks for restore, compromised account, leaked secret, tenant
      suspension, domain/TLS failure, search rebuild, queue poison, incident
      communication, and rollback/forward fix.
- [x] Capacity report with reproducible local load-test evidence.
- [x] Beta feedback intake and a permissioned triage queue with audit records.
- [x] Beta program document with scope, triage priorities, and exit criteria.
- [x] Feedback pruning script with a 180-day default retention for resolved and
      dismissed reports.
- [x] Alerting and on-call runbook, backup policy proposal, and external blocker
      register.
- [ ] Owner-approved retention schedule and a deployed prune job.
- [ ] Staging environment with production-like data and traffic.
- [ ] On-call rotation and escalation contacts.
- [ ] TLS automation, DNS runbook ownership, and certificate monitoring.
- [ ] Production deployment, rollback rehearsal, and smoke-test automation.

## Known production blockers

1. PostgreSQL RLS production review: local enforcement, a non-owner runtime
   role, and a local restore drill are complete; the policies and role split
   still need review against the managed database and real data.
2. Managed backups with approved RPO/RTO and a production restore drill.
3. Object storage/CDN and production media antivirus.
4. Verified production email sender and TLS automation.
5. Staging deployment, paging, and on-call ownership.
6. Independent security review and manual accessibility audit.
7. Owner-approved feedback retention schedule and a deployed prune job.
8. Production secret manager and durable CSP report collection/triage. The
   local intake validates and logs reports; a password, TOTP, or passkey step-up
   challenge is implemented locally.

Infrastructure and third-party blockers are tracked with acceptance evidence in
`docs/operations/EXTERNAL_BLOCKERS.md`.

Stage 12 has started with a local, read-only Wiki JSON export. It is not part of
the Stage 11 launch acceptance and has no production approval. Import is
deferred to a separate decision.

## Sign-off

| Role | Name | Decision | Date |
|---|---|---|---|
| Owner | pending | pending | pending |
