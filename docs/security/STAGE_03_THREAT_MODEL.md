# Stage 03 Threat Model — Identity and Account Security

- **Date:** 2026-12-04
- **Scope:** registration, email verification, sign-in, sessions, profile and
  preferences, password recovery, and the browser-to-API auth boundary
- **Status:** Implemented baseline; Revision 2 uses Better Auth; not a formal penetration test
- **Related:** `docs/07_SECURITY_AND_PRIVACY.md`,
  `docs/adr/0003-identity-and-sessions.md`,
  `docs/adr/0004-better-auth-and-resend.md`,
  `docs/reports/STAGE_03_REPORT.md`

> **Revision 2:** D-09 was resolved in favour of Better Auth with optional OIDC
> and Resend. Better Auth now owns credential storage, verified sessions,
> verification, recovery, and rate limiting; the NestJS API validates sessions by
> introspection. Threats below remain relevant, but the custom session/CSRF
> controls described in the original model are replaced by Better Auth's signed
> HttpOnly cookies, trusted-origin checks, and database-backed rate limits. New
> residual risks: API dependence on the web auth endpoint, cross-origin cookie
> scope in production, unverified Resend sender, and untested live OIDC.

## 1. Assets

| Asset | Why it matters |
|---|---|
| Password | Reuse enables account takeover beyond KUROHA |
| Session token | Grants access to the account until expiry or revocation |
| Email address | Identity key, recovery target, and private account data |
| Profile and preferences | Personal data and theme/locale settings |
| Verification and reset tokens | Can prove email ownership or reset a password |
| Authentication events | Needed for investigation without storing secrets |
| Database credentials and signing material | Compromise bypasses application controls |

Tenant data, Wiki roles, content, media, and moderation records are **out of
scope** for Stage 03 and are not present yet.

## 2. Actors and trust boundaries

| Actor | Trust |
|---|---|
| Anonymous visitor | Untrusted; may attempt registration, login, or recovery |
| Authenticated user | Untrusted input, but may act on their own account |
| Browser | Untrusted execution environment; cookies are the credential boundary |
| Web application | Trusted to render, not trusted as an authorization source |
| API | Trusted policy enforcement point for identity |
| PostgreSQL | Trusted data store; access limited to the API |
| Operator / owner | Privileged; production access is not implemented in this stage |

Boundaries:

1. Browser to web: no session token is exposed to JavaScript.
2. Browser to API: CORS allowlist, Origin/Sec-Fetch-Site guard, CSRF
   double-submit, and HttpOnly session cookie.
3. API to PostgreSQL: parameterized SQL and a single connection pool.
4. API to logs: request IDs and auth events, never passwords or tokens.

## 3. Threat analysis

| ID | Threat | Control in Stage 03 | Residual risk |
|---|---|---|---|
| T-01 | Credential stuffing or brute force | Argon2id; per-IP and per-email login limits; generic failure response; timing-equalized dummy hash for unknown accounts | No MFA, no breached-password check, no device reputation |
| T-02 | Account enumeration through registration or recovery | Generic 202 message for existing/unknown addresses; no dev token for an existing account; generic recovery response | Timing differences are reduced but not proven absent |
| T-03 | Password database theft | Argon2id with per-password salt; hashes never logged | Argon2 parameters must be reviewed as hardware changes |
| T-04 | Session theft through XSS | Session cookie is HttpOnly; no token in `localStorage`; CSP is report-only on web | XSS could still act in the page and read the CSRF cookie; CSP is not enforced |
| T-05 | CSRF on state-changing requests | Double-submit cookie with `X-CSRF-Token`, `SameSite=Lax`, Origin/Sec-Fetch-Site guard | No-session public auth endpoints rely on Origin; older browsers without Fetch Metadata are covered only by Origin |
| T-06 | Session fixation | A new opaque token is generated at login; no pre-login session is adopted | Token is not rotated on every privilege change; no privilege change exists yet |
| T-07 | Stolen session replay | Server-side revocation, expiry, logout, password-reset revocation of all sessions | No device binding, anomaly detection, or immediate global revocation UI for all users |
| T-08 | Reset-token guessing or replay | Random 32-byte token, SHA-256 hash at rest, single use, expiry, rate limit | Email delivery is not connected in production; reset links are not yet observable end to end |
| T-09 | Verification-token abuse | Random token, hashed at rest, single use, 24-hour expiry, verification rate limit | Same email-delivery gap as reset |
| T-10 | Account takeover through recovery | Generic responses, rate limits, token hashing, all sessions revoked on reset | No MFA or support-assisted recovery policy |
| T-11 | Malicious Origin or CORS abuse | Exact `WEB_ORIGIN` allowlist; credentials enabled only for that origin; unsafe cross-site requests rejected | Misconfigured production origin would widen the boundary |
| T-12 | Session cookie leakage across hosts | Cookies are host-only by default; `COOKIE_DOMAIN` is opt-in | Multi-tenant cookie scope is undecided and must not be broadened before Stage 04 |
| T-13 | Secret leakage in logs or errors | Error envelope omits stacks; auth events store hashes, not raw emails/tokens; request IDs are random | Operator logging configuration is not production-tested |
| T-14 | Rate-limit bypass by distributed clients | Database-backed fixed windows keyed by IP hash and email hash | A single shared IP can throttle many users; multiple API instances share the table but not an edge limiter |
| T-15 | Database compromise | API-only access; parameterized queries; least-privilege deployment is not yet configured | Local development uses a known password; production credentials and network policy are not set |
| T-16 | Malicious profile input | DTO validation, length limits, locale pattern, preference key/value sanitization, React escaping | No content moderation or HTML rendering in profiles |
| T-17 | Open redirect after login | No redirect target is accepted from the query string | Future `next` parameters must be allowlisted |
| T-18 | Audit gap | Append-only-style auth events for register, login, logout, verify, recovery, reset, revoke | No retention policy, external audit sink, or admin review UI |

## 4. Security properties verified by tests

The Jest suite covers:

- Registration, verification, login, profile update, preference update, session
  listing, and logout.
- HttpOnly and `SameSite=Lax` session cookie flags; no `Secure` flag in the
  local test environment.
- Missing or mismatched CSRF token returns 403.
- Cross-site Origin returns 403.
- Unauthenticated `/users/me` returns 401.
- Duplicate registration returns a generic response without a development
  token.
- Unverified login is rejected.
- Wrong password and unknown email return the same 401 response.
- Recovery request, reset, session revocation, old-password rejection, token
  reuse rejection, and new-password login.
- Revoking another session invalidates that session while the current session
  remains valid.
- Registration rate limiting returns 429 after the configured limit.

The Playwright suite covers the browser flows for registration, verification,
login, profile update, sign-out, recovery, reset, and axe checks on the login and
registration pages.

## 5. Explicitly not covered

- MFA, passkeys, SSO, and administrative step-up authentication.
- Email delivery, bounce handling, and deliverability.
- Tenant membership, Wiki roles, and cross-tenant authorization (Stage 04).
- Production secret management, key rotation, WAF, DDoS, and bot detection.
- Backups, restore drills, retention, and legal hold.
- Privacy notices, consent, export, and deletion workflows.
- Manual penetration testing, screen-reader testing, and Firefox/WebKit
  coverage.

## 6. Required follow-ups before production

1. Connect a transactional email provider and set
   `AUTH_DEV_EXPOSE_TOKENS=false` outside local development.
2. Decide MFA scope for platform administrators and Wiki owners.
3. Define cookie scope for the portal, Wiki subdomains, and verified custom
   domains.
4. Add a distributed or edge rate limiter if the API scales beyond one instance.
5. Move production database credentials into a managed secret store and apply
   least privilege.
6. Enforce CSP after the production asset and reporting design is settled.
7. Add audit retention, access control, and an investigation workflow.
8. Add session anomaly signals only after a privacy review.
9. Re-run this threat model when tenant authorization and content permissions
   are introduced.
