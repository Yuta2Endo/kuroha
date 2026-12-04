# KUROHA Beta Program

- Status: defined locally; no external participants have been invited
- Date: 2026-12-04
- Related: `docs/RELEASE_READINESS.md`, `docs/reports/STAGE_11_REPORT.md`

This document defines how a controlled beta is run before any public launch. It
does not claim that a beta has already operated, that participants exist, or
that response times are contractual. No deployment, invitation, or production
data change has been performed.

## Purpose

The beta exists to find defects and usability barriers with real people before
opening registration to the public. It is a stabilization phase, not a marketing
launch.

## Scope

In scope for beta participants:

- registration, email verification, sign-in, recovery, and profile management;
- Wiki creation, activation, visibility, and theme settings;
- page authoring, publishing, revisions, and public reading;
- media upload and the controlled media route;
- global and Wiki search;
- talk pages, reports, moderation, and notifications;
- beta feedback submission through `/feedback`.

Out of scope:

- custom domains and public TLS;
- payments, billing, or paid plans;
- invitations to non-registered users;
- data export or account deletion self-service;
- any promise of uptime, response time, or data durability.

## Participants

A beta cohort is small and named. Each participant is told, in writing:

- the product is unstable and data may be reset during the beta;
- they should not upload sensitive personal data or confidential material;
- feedback is stored with their account and read by maintainers;
- participation can end at any time.

No participant is added until the owner approves the cohort and a staging or
beta environment exists.

## Feedback intake

The only supported channel is the in-product form at `/feedback`. It is available
to signed-in users and captures:

- category: bug, usability, accessibility, performance, content, or other;
- a message of 10-4000 characters;
- an optional page path;
- the reporter account and timestamps.

Submission is rate limited to five reports per user per hour. Reports are stored
in `beta_feedback` and are visible only to platform staff with
`platform:feedback_manage` (platform administrators and support staff). Auditors
cannot read the feedback queue.

Maintainers triage from `/platform/feedback`:

- `open` - new, not yet reviewed;
- `triaged` - reviewed, accepted, and assigned or deferred with notes;
- `resolved` - fix shipped or answer given;
- `dismissed` - not a defect, duplicate, or out of scope.

Moving an item records `platform.feedback_triaged` in the append-only audit
trail with the previous and new status.

## Triage priorities

Best-effort ordering, not a service-level agreement:

1. Security, data loss, cross-tenant exposure, and account takeover.
2. Broken primary journeys: registration, sign-in, create, publish, read.
3. Accessibility barriers in primary journeys.
4. Other defects.
5. Usability, performance, and content suggestions.

There is no on-call rotation, paging, or contractual response time. Production
readiness still requires an owner-approved support model.

## Exit criteria for public launch

The beta gate is a human decision. Before the owner approves public launch:

- [ ] No open critical or high security defect.
- [ ] No known cross-tenant exposure or privilege-escalation path.
- [ ] Registration, verification, sign-in, recovery, create, publish, read, and
      moderation complete on the target environment.
- [ ] Restore drill passes against the target environment, with approved RPO/RTO.
- [x] MFA is available for platform staff and Wiki owners. TOTP and passkeys are
      implemented and enforced by production configuration; a step-up challenge
      (password or authenticator code) guards privileged mutations, and a
      passkey assertion for step-up remains a follow-up.
- [x] PostgreSQL row-level security is enforced locally with a non-owner runtime
      role, forced policies, app-role suites, and a local restore drill. A
      production policy review and managed restore drill remain owner actions;
      see `docs/security/RLS_DESIGN.md`.
- [ ] Managed backups, object storage, and media scanning are operating.
- [ ] Alerting and an on-call owner exist for availability, error rate, readiness,
      and audit-chain failure.
- [ ] Accessibility review covers primary journeys on desktop and mobile.
- [ ] All beta feedback marked `open` is triaged, and release-blocking reports
      are `resolved` or explicitly `dismissed` with a reason.
- [ ] Legal pages, privacy notice, and terms are reviewed for the launch scope.

## Known limitations to disclose to participants

- MFA supports TOTP and passkeys. Privileged mutations require a recent step-up
  using either the account password or a fresh authenticator code; a passkey
  assertion for step-up is not available.
- PostgreSQL row-level security is enforced locally: forced policies, a non-owner
  runtime role, and request/public/platform contexts. A production policy
  review and managed restore drill are still required.
- Media is stored on the local filesystem, without antivirus scanning.
- Search indexing is synchronous with publish; a worker-based index is not built.
- Notifications are in-product only; no email or push delivery.
- Wiki member invitations require an existing account.
- No account deletion, data export, or audit export yet.
- The CSP is enforced in production but still allows inline scripts.
- No production deployment, backup schedule, or uptime commitment exists.

## Data handling

Feedback is operational data, not content. It is read by platform staff for
triage, referenced in audit metadata by identifier and status only, and never
included in request logs. Resolved and dismissed feedback is deleted after
`FEEDBACK_RETENTION_DAYS` (default 180) by
`pnpm --filter @kuroha/api db:prune-feedback`. The script is implemented but not
yet scheduled; the owner must confirm the period before a public launch.
