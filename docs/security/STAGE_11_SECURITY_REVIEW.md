# Stage 11 Security Review

- Date: 2026-12-04
- Scope: local Stage 11 beta and stabilization changes
- Method: manual code review, authorization matrix review, targeted negative
  tests, dependency audit, and repository secret scan
- Result: no new critical or high finding left unfixed in the reviewed scope;
  production blockers remain and are listed below

This is an internal review, not an independent penetration test. It does not
certify the platform for production.

## 1. Reviewed surfaces

- authentication and session handling in `apps/web/lib/auth.ts` and
  `apps/api/src/auth/session.guard.ts`;
- request middleware order and CORS in `apps/api/src/app.setup.ts`;
- tenant context, Wiki permissions, and member management in `apps/api/src/tenancy`;
- platform roles, support access, audit, and feature flags in
  `apps/api/src/platform`;
- media upload and delivery in `apps/api/src/media` and
  `apps/web/app/api/media`;
- feedback intake and triage in `apps/api/src/feedback`;
- security headers and CSP in `apps/web/next.config.ts`;
- dependency and secret exposure.

## 2. Findings and disposition

### F1. No Origin validation on unsafe API requests - fixed

The API accepted state-changing requests from any origin as long as the session
cookie was present. `SameSite=Lax` reduced but did not eliminate the risk.

Fix: `apps/api/src/common/origin-guard.middleware.ts` rejects `POST`, `PUT`,
`PATCH`, and `DELETE` requests whose `Origin` is present and not in
`WEB_ORIGIN` or the comma-separated `TRUSTED_ORIGINS`. Requests without an
`Origin` header still pass because non-browser clients and tests do not send
one, and the session cookie remains required. Local subdomain origins are
allowed only outside production.

Verification: `apps/api/test/security.e2e-spec.ts` covers untrusted origins,
malformed origins, the portal origin, local Wiki subdomains, absent origins, and
safe methods.

Residual: this is defense in depth, not a token-based CSRF scheme. The session
cookie remains `SameSite=Lax` and `HttpOnly`.

### F2. CSP was report-only and permissive - fixed for production

The Content Security Policy was report-only, always allowed `unsafe-eval`, and
hardcoded `https://api.kuroha.org` in `connect-src`.

Fix in `apps/web/next.config.ts`:

- production sends an enforcing `Content-Security-Policy`; development keeps
  `Content-Security-Policy-Report-Only` so the dev overlay and HMR are not
  broken;
- `unsafe-eval` is removed in production;
- `connect-src` derives from `NEXT_PUBLIC_API_BASE_URL` instead of a hardcoded
  host;
- adds `object-src 'none'`, `frame-src 'none'`, `manifest-src 'self'`,
  `worker-src 'self' blob:`, `media-src 'self' blob:`, and
  `upgrade-insecure-requests` in production.

Residual: `script-src` still allows `'unsafe-inline'` because Next.js injects
inline bootstrap scripts without a nonce. Moving to a nonce-based CSP requires
staging verification.

### F3. Feedback could be submitted without a limit - fixed

Feedback is a write endpoint tied to an account. It now allows five submissions
per user per rolling hour and returns `429 FEEDBACK_RATE_LIMITED` beyond that.
The limit uses the same `auth_rate_limits` table as community writes.

Verification: `apps/api/test/feedback.e2e-spec.ts` submits five reports and
asserts the sixth is rejected.

### F4. Feedback queue permissions - verified

`platform:feedback_manage` is granted to `platform_admin` and `support`, not to
`auditor`. Tests assert that an auditor receives 403 on list and triage, an
ordinary user receives 403, and an unknown item returns 404. Triage writes an
audit event.

### F5. Stale product copy claimed accounts were unavailable - fixed

The footer and `/create` page still described a preview with no accounts or
publishing. `/create` is now a working, authenticated Wiki creation form, and
the footer describes the beta truthfully. `/feedback` is linked from the footer.

### F6. Unauthenticated feedback page exposes a form - accepted

`/feedback` renders without a session so the submit action can return a clear
sign-in prompt. No data is accepted without a session; the API guard rejects
anonymous posts with 401. This is intentional and tested.

### F7. Feedback contains user-authored text - accepted with controls

Feedback is stored as plain text, rendered as text, never interpreted as
Markdown or HTML, and visible only to platform staff with the dedicated
permission. It is excluded from request logs. Input is length-limited and
trimmed. There is no retention policy yet; this is a launch blocker tracked in
`docs/RELEASE_READINESS.md`.

## 3. Authorization matrix (feedback)

| Actor | Submit | List | Triage |
|---|---|---|---|
| Anonymous | 401 | 401 | 401 |
| Signed-in user | 201, rate limited | 403 | 403 |
| Platform auditor | 201, rate limited | 403 | 403 |
| Platform support | 201, rate limited | 200 | 200 |
| Platform admin | 201, rate limited | 200 | 200 |

## 4. Controls verified

- Tenant boundaries are enforced by server-side guards and explicit `wiki_id`
  predicates; cross-tenant negative tests remain in the API suite.
- Platform routes require an active platform role plus a named permission.
- The audit trail is append-only and hash-chained; triage records status
  transitions without copying the feedback message.
- Uploads remain type- and size-limited with a controlled delivery route.
- Request logs contain no query strings, cookies, bodies, or content.
- Secrets are not committed; `pnpm security:secrets` and
  `pnpm audit --prod --audit-level high` pass. Five moderate npm advisories
  remain below the blocking threshold.

## 5. Residual and production blockers

| Risk | Status | Required before production |
|---|---|---|
| No MFA or step-up for platform staff and Wiki owners | open | Implement TOTP/WebAuthn and enforce for privileged roles |
| No PostgreSQL row-level security | open | Add RLS as defense in depth |
| No media antivirus or object storage | open | Scan uploads; move media to versioned object storage |
| CSP allows inline scripts | accepted for beta | Nonce-based CSP verified in staging |
| Origin check is not a CSRF token | accepted for beta | Evaluate double-submit or signed token if cookie scope widens |
| No independent penetration test | open | Commission a review before public launch |
| No feedback retention policy | open | Define retention and deletion before public launch |
| Session validation calls the web auth service per request | accepted | Add a caching or token strategy with revocation tests |

## 6. Reproduce the checks

```bash
pnpm test:api
pnpm security:secrets
pnpm audit --prod --audit-level high
```

`apps/api/test/security.e2e-spec.ts` and
`apps/api/test/feedback.e2e-spec.ts` are the review's executable evidence.
