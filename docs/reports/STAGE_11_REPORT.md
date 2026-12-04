# Stage 11 Report: Beta and Stabilization

- Date: 2026-12-04
- Branch: `stage-11-beta`
- Scope: beta feedback, defect remediation, internal security review,
  accessibility checks, performance indexes, and beta readiness
- Gate: owner decision on public launch

## 1. Scope and non-goals

Completed:

- Working authenticated Wiki creation at `/create`, replacing an informational
  page that said creation was unavailable.
- In-product beta feedback at `/feedback` with categories, optional page path,
  plain-text storage, and a five-per-hour per-user limit.
- Platform feedback triage at `/platform/feedback` behind
  `platform:feedback_manage`, with audited status transitions.
- Request-origin validation for unsafe API methods.
- Enforcing production CSP with a derived API origin and no `unsafe-eval`;
  development keeps report-only.
- Performance indexes for audit, membership, notification, and revision paths.
- Internal security review with executable negative tests.
- Beta program document and updated release-readiness review.
- Accessibility checks for the new beta pages and corrected stale product copy.

Not in scope:

- Any deployment, DNS change, TLS issuance, or production migration.
- MFA, PostgreSQL RLS, object storage, or malware scanning.
- An independent penetration test or manual accessibility audit.
- A real external beta cohort or production capacity measurement.

## 2. Beta feedback

- Migration `011_beta_feedback.sql` adds `beta_feedback` with category, message,
  page path, status, triage notes, triager, and timestamps.
- `POST /api/v1/feedback` requires a session, validates category and message
  length, and enforces five reports per user per rolling hour.
- `GET /api/v1/platform/feedback?status=` and
  `PATCH /api/v1/platform/feedback/{feedbackId}` require
  `platform:feedback_manage`. Platform administrators and support have it;
  auditors do not.
- Triage writes `platform.feedback_triaged` with category and status transition
  only. The message body is never copied into audit metadata or request logs.
- The web queue shows counts by status, a filter, reporter, page path, message,
  and a triage form.

## 3. Defect remediation and usability

- `/create` now creates a Wiki, auto-suggests a slug, enforces the slug pattern,
  reports taken slugs, and sends the owner to Wiki settings.
- The footer no longer claims that accounts and publishing are unavailable; it
  describes the beta truthfully and links to `/feedback`.
- A content test that matched the old copy by the substring "Controlled" was
  narrowed to the article body, fixing a real locator fragility introduced by the
  new footer text.

## 4. Security review

See `docs/security/STAGE_11_SECURITY_REVIEW.md`. Summary:

- F1 fixed: foreign `Origin` on unsafe methods → 403 `CSRF_ORIGIN_REJECTED`.
- F2 fixed: production CSP is enforcing, drops `unsafe-eval`, and derives
  `connect-src` from configuration.
- F3 fixed: feedback writes are rate-limited.
- F4 verified: feedback list and triage are permission-gated and audited.
- F5 fixed: stale product copy.
- F6 accepted: the feedback form renders signed out but the API rejects
  anonymous posts.
- F7 accepted with controls: plain-text feedback, permissioned visibility,
  excluded from logs; retention remains open.

Executable evidence: `apps/api/test/security.e2e-spec.ts` and
`apps/api/test/feedback.e2e-spec.ts`.

## 5. Accessibility

- Beta E2E runs axe on `/feedback` and the created Wiki settings page.
- The feedback form has labelled controls, a described hint, a visible success
  message, and a sign-in alternative.
- The create form has labelled name, slug, and purpose fields with pattern and
  slug hints.
- Keyboard focus, reduced motion, and skip-link behavior are unchanged from the
  Stage 02–09 baseline.
- A full manual accessibility audit on real assistive technology remains a
  public-launch requirement.

## 6. Performance

- Migration `012_performance_indexes.sql` adds five indexes for audit ordering,
  audit action filters, membership status checks, unread notifications, and
  revision history.
- The Stage 11 local load run returned 34,360 requests, 0 errors, 3,434.63
  requests/sec, p50 6.09 ms, p95 10.99 ms, p99 13.22 ms.
- This is within run-to-run loopback variance of the Stage 10 baseline and is not
  presented as a regression or an improvement.
- Details: `docs/reports/STAGE_11_PERFORMANCE_REPORT.md` and
  `docs/reports/STAGE_11_LOAD_TEST_READ_MIX.json`.

## 7. Tests

- `apps/api/test/feedback.e2e-spec.ts`: 8 tests covering creation, anonymous
  rejection, validation, rate limit, support list and triage with audit, counts
  and filters, auditor/outsider denial, and unknown identifiers.
- `apps/api/test/security.e2e-spec.ts`: 6 tests covering untrusted, malformed,
  portal, and local-subdomain origins, absent origins, and safe methods.
- `apps/web/e2e/beta.spec.ts`: Wiki creation through the UI, feedback
  submission with a page path, footer link, signed-out prompt, and axe checks.
- API totals: 9 suites / 45 tests. Unit totals: 5 files / 16 tests. E2E: 39
  passed, 1 intentionally skipped.

## 8. Verification

| Command | Result |
|---|---|
| `pnpm format:check` | clean |
| `pnpm lint` | clean (known Next Pages-directory warning only) |
| `pnpm typecheck` | all 7 workspace projects pass |
| `pnpm test` | 5 files / 16 tests pass |
| `pnpm test:api` | 9 suites / 45 tests pass |
| `pnpm build` | Next.js 45 routes; API and worker compile |
| `pnpm test:e2e` | 39 passed, 1 intentionally skipped |
| `pnpm security:secrets` | passes |
| `pnpm audit --prod --audit-level high` | passes; 5 moderate advisories remain |
| `pnpm load:test` | error rate 0%, p95 10.99 ms, thresholds pass |
| `pnpm --filter @kuroha/api db:drill` | counts match; audit chain valid (Stage 10 evidence) |

## 9. Limitations and follow-ups

- No external beta has run; no participant has been invited.
- No deployment, staging environment, TLS, or production data exists.
- MFA, RLS, managed backups, object storage, media scanning, retention policy,
  nonce-based CSP, alerting, and on-call remain open.
- The load test is a loopback microbenchmark, not production capacity.
- Feedback has no automatic retention or deletion.
- Wiki invitations still require an existing account.

## 10. Gate checklist

- [x] Beta feedback intake and triage are implemented and tested.
- [x] `/create` is a working, authenticated flow.
- [x] Unsafe cross-origin API requests are rejected.
- [x] Production CSP is enforcing and narrower than development.
- [x] Internal security review records findings, fixes, and residual risk.
- [x] New beta pages have automated accessibility checks.
- [x] Performance indexes are applied and the load test passes its thresholds.
- [x] Beta program and release-readiness documents exist.
- [x] Quality gates pass locally.
- [x] No deployment, DNS change, production migration, or push was performed.

## 11. Gate decision

Local beta evidence is complete. Public launch is **not** approved. The owner
must decide whether to run a controlled external beta and must accept or close
the production blockers in `docs/RELEASE_READINESS.md` before any public launch.

Stage 12 has not started.
