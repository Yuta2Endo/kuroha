# Stage 11 Follow-up: Production Blocker Closure

- Date: 2026-12-04
- Branch: `stage-11-beta`
- Scope: first local round of public-launch blocker closure
- Gate: not approved; local capability improved, infrastructure blockers remain

This report records what was implemented after the Stage 11 beta review when the
owner asked to close production blockers before Stage 12. It separates local
capability from infrastructure that cannot be created without an owner decision,
accounts, or spending.

## 1. Closed locally

### TOTP two-factor authentication

- Better Auth `twoFactor` plugin with issuer `KUROHA`, six-digit TOTP, and backup
  codes.
- Migration `013_two_factor.sql` adds `"user"."twoFactorEnabled"` and the
  `"twoFactor"` table with user and secret indexes.
- Account page: enable with password confirmation, manual secret and setup URI,
  backup codes, code verification, and disable with password.
- Sign-in: a 2FA-enabled account receives `twoFactorRedirect` and must submit a
  TOTP or backup code before a session is usable.
- Server-side enforcement:
  - `REQUIRE_PLATFORM_MFA=true` makes every platform route return 403
    `PLATFORM_MFA_REQUIRED` for staff without MFA.
  - `REQUIRE_WIKI_OWNER_MFA=true` makes owner/admin privileged actions return
    403 `WIKI_MFA_REQUIRED`.
  - Production configuration validation rejects either flag when false.
- Tests: `apps/api/test/mfa.e2e-spec.ts` covers platform 403 → 200 after
  enrolment, Wiki owner 403 → 200, and an editor without MFA still creating
  pages.

### Nonce-based Content Security Policy

- CSP moved from static headers to `apps/web/middleware.ts`.
- Per-request nonce, `strict-dynamic`, no `unsafe-eval` in production, API origin
  derived from `NEXT_PUBLIC_API_BASE_URL`, `object-src 'none'`,
  `frame-ancestors 'none'`, `upgrade-insecure-requests` in production.
- Production sends an enforcing header; development keeps report-only so the
  Next.js development overlay works.

### Feedback retention

- `pnpm --filter @kuroha/api db:prune-feedback` deletes resolved and dismissed
  feedback older than `FEEDBACK_RETENTION_DAYS` (default 180; under 30 refused
  unless explicitly forced).
- Dry sanity run on `kuroha_test` deleted zero rows and reported the remaining
  open reports.

### Audit-chain verification in CI

- `pnpm --filter @kuroha/api audit:verify` recomputes the hash chain and exits
  non-zero when invalid.
- CI runs it after migrations, so a broken chain blocks the pipeline.

### Alert rules and operations documents

- `deploy/observability/alerts.yml` with API down, readiness failure, 5xx rate,
  p95 latency, memory, and missing-metrics rules.
- `docs/runbooks/alerting-and-on-call.md`.
- `docs/operations/BACKUP_POLICY.md` proposes RPO 24h / RTO 4h and retention.
- `docs/security/RLS_DESIGN.md` designs row-level security without enabling it.
- `docs/ACCESSIBILITY_AUDIT.md` records automated coverage, manual checks, and
  the pre-launch assistive-technology procedure.
- `docs/operations/EXTERNAL_BLOCKERS.md` lists owner actions and acceptance
  evidence.
- ADR 0013 records the decisions.

## 2. Verification

| Command | Result |
|---|---|
| `pnpm format:check` | clean |
| `pnpm lint` | clean (known Next Pages-directory warning) |
| `pnpm typecheck` | 7/7 workspace projects |
| `pnpm test` | 5 files / 17 tests |
| `pnpm test:api` | 10 suites / 48 tests |
| `pnpm build` | Next.js 45 routes; API and worker compile |
| `pnpm test:e2e` | 39 passed, 1 intentionally skipped |
| `pnpm security:secrets` | passes; tracked-file count reported by the command |
| `pnpm audit --prod --audit-level high` | passes; 5 moderate advisories remain |
| `db:prune-feedback` on `kuroha_test` | deleted 0; 180-day cutoff |
| `audit:verify` | valid chain, 62 events |

The E2E run happened after the CSP middleware change, so the nonce path is
covered in development report-only mode. Production enforcement has not been
verified in a staging deployment.

## 3. Still open

1. PostgreSQL RLS is designed but not enabled; the application still connects as
   the database owner.
2. Managed backups, approved RPO/RTO, encryption, retention, and a
   production-sized restore drill.
3. Object storage/CDN and real media antivirus.
4. Verified production email sender and automated TLS.
5. Staging deployment, dashboards, paging, and on-call ownership.
6. Independent security review and manual assistive-technology audit.
7. Owner-approved feedback retention schedule and a deployed prune job.
8. Production secret manager and CSP report collection. Passkeys and a
   password-or-TOTP step-up challenge are implemented locally; a passkey step-up
   assertion and CSP triage remain.

These require infrastructure, third-party services, or owner approval and are
not simulated. Public launch is still not approved. Stage 12 has not started.
