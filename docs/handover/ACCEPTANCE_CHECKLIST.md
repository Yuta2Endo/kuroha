# Acceptance Checklist

- Purpose: define the evidence required before public launch
- Current decision: **public launch not approved**
- Gate owner: product owner

A checked item requires evidence in the repository or an environment, not a
verbal assurance. Record links, command output, screenshots, or report paths.

## 1. Launch blockers

| # | Blocker | Local status | Required evidence before launch |
|---|---|---|---|
| 1 | PostgreSQL row-level security | Request context and Stage C policies locally; not enforced | Non-owner app role; RLS policies on all tenant tables including public/platform contexts; cross-tenant negative tests pass with RLS on; staged rollout plan executed through Stage E |
| 2 | Managed backups, RPO/RTO, production restore drill | Tooling and local drill only | Provider backups + PITR enabled; owner-approved RPO/RTO; encrypted off-site copy; production-sized restore drill with measured time |
| 3 | Object storage/CDN and media antivirus | Local filesystem + signature scan | Uploads stored in versioned object storage; real antivirus scanning on upload; delivery through CDN with correct cache and access headers |
| 4 | Verified email sender and TLS automation | Resend optional; TLS manual/absent | Verified sending domain; DMARC/DKIM/SPF configured; bounce handling; automated certificate issuance and renewal for apex, wildcard, and custom domains |
| 5 | Staging, alerting, paging, on-call | Alert rules and runbook only | Staging environment with synthetic data; alerts routed to a real destination; named on-call owner and escalation path; rollback rehearsed |
| 6 | Independent security review and manual accessibility audit | Internal review + automated axe | Pentest report with critical/high findings resolved; manual NVDA/VoiceOver and keyboard audit of primary journeys; fixes verified |
| 7 | Feedback retention schedule and deployed prune job | Script and 180-day default | Owner-approved retention period; scheduled job with failure alerting; documented deletion evidence |
| 8 | Step-up, secret manager, CSP reports | Password step-up, passkeys, and CSP report collection are implemented locally; production secret manager and phishing-resistant step-up are not | Production secret manager with rotation; TOTP/passkey step-up assertion; CSP report triage and staging verification |

## 2. Staging acceptance

- [ ] Deployed from the same artefact digests intended for production.
- [ ] `NODE_ENV=production`, demo mode off, dev token exposure off.
- [ ] MFA flags true and tested for platform staff and Wiki owners.
- [ ] `METRICS_TOKEN` set; unauthenticated metrics request returns 401.
- [ ] Readiness probe wired; database failure returns 503.
- [ ] Registration, verification, sign-in, TOTP, recovery, and sign-out pass.
- [ ] Wiki create, activate, theme, page create/publish/read, revision restore pass.
- [ ] Media upload, scan rejection, and controlled delivery pass.
- [ ] Search returns only visible content; private Wiki is not exposed.
- [ ] Talk, report, moderation, notification, and feedback triage pass.
- [ ] Cross-tenant API negative suite passes against staging.
- [ ] Backup runs; drill restores counts and a valid audit chain.
- [ ] Audit chain verification is scheduled and green.
- [ ] Alerts fire in a controlled test and reach the on-call destination.
- [ ] Load test executed with realistic mix; thresholds approved by the owner.
- [ ] Accessibility checks pass on desktop and mobile primary journeys.
- [ ] Rollback to the previous release rehearsed.

## 3. Production acceptance

- [ ] Owner signs `OWNER_DECISIONS.md`.
- [ ] All eight blockers have evidence.
- [ ] Legal pages, privacy notice, and terms reviewed for launch scope.
- [ ] Support process and response expectations published.
- [ ] Incident communication channel and status page ready.
- [ ] Monitoring retention and access approved.
- [ ] Data deletion/export policy defined.
- [ ] Launch window and rollback decision-maker named.
- [ ] Post-launch review scheduled.

## 4. Evidence log

| Date | Item | Evidence | Verified by |
|---|---|---|---|
| 2026-12-04 | Local MFA enforcement | `apps/api/test/mfa.e2e-spec.ts`, 10 suites / 48 tests | Local CI |
| 2026-12-04 | Nonce CSP | `apps/web/middleware.ts`, build + E2E | Local CI |
| 2026-12-04 | Local restore drill | `docs/reports/STAGE_10_RESTORE_DRILL.md` | Local CI |
| 2026-12-04 | Audit chain | `audit:verify`, 62 events valid | Local CI |
| 2026-12-04 | Secret scan | `pnpm security:secrets`, 376 files | Local CI |

## 5. Sign-off

| Role | Name | Decision | Date |
|---|---|---|---|
| Product owner | pending | pending | pending |
| Engineering lead | pending | pending | pending |
| Security reviewer | pending | pending | pending |
| Operations owner | pending | pending | pending |
