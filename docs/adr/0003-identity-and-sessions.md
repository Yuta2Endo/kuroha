# ADR 0003: First-party identity and opaque sessions

- **Status:** Superseded by ADR 0004 (Better Auth + Resend). Retained for history.
- **Date:** 2026-12-04
- **Owners:** Project owner
- **Related:** `docs/03_SYSTEM_ARCHITECTURE.md`, `docs/05_DATA_MODEL.md`,
  `docs/06_API_CONTRACT.md`, `docs/07_SECURITY_AND_PRIVACY.md`,
  `docs/reports/STAGE_03_REPORT.md`, `docs/adr/0004-better-auth-and-resend.md`

> **Superseded:** The owner selected Better Auth for D-09 after this ADR was
> written. The active identity design is ADR 0004. This document describes the
> retired custom implementation and the reasoning that led to it.

## Context

Stage 03 introduces registration, sign-in, email verification, account recovery,
profiles, preferences, and session management. The product documentation
requires HttpOnly cookies, CSRF protection, strong password hashing, rate limits,
session rotation and revocation, audit events, and no account enumeration. The
identity-provider decision (D-09) is still open, and no email provider, MFA
provider, tenant model, or production hosting has been selected.

The owner asked for the best implementation without waiting for a separate
provider decision. The choice therefore has to be small, reversible, testable,
and honest about what it does not provide.

## Decision

Use a first-party identity implementation in the NestJS API:

- Email and password registration with a verified email address.
- Argon2id password hashing through `@node-rs/argon2` with 19 MiB memory,
  two iterations, one lane, and a 32-byte output.
- Opaque session tokens: 32 random bytes, base64url-encoded. Only a SHA-256 hash
  is stored in PostgreSQL.
- PostgreSQL 18 as the identity store, accessed through `pg` and hand-written
  SQL migrations. Prisma is not introduced in this stage.
- Session cookies are `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` when
  `COOKIE_SECURE=true`. `COOKIE_DOMAIN` is optional and unset locally.
- CSRF uses a double-submit cookie: a non-HttpOnly `kuroha_csrf` cookie must
  match the `X-CSRF-Token` header on unsafe requests when a session cookie is
  present.
- A global Origin/Sec-Fetch-Site guard rejects cross-site unsafe requests.
- Email verification and password-reset tokens are random, hashed at rest,
  single-use, and time-limited.
- Login, registration, and recovery use database-backed fixed-window rate
  limits. Generic responses avoid account enumeration.
- All authentication responses use `Cache-Control: private, no-store`.
- Authentication events are recorded without raw emails, passwords, or tokens.
- Development-only verification and reset tokens are returned when
  `AUTH_DEV_EXPOSE_TOKENS=true`; production must leave this false and connect an
  email provider.

The web application talks to the API with `credentials: 'include'`, reads the
CSRF cookie, and sends the header on unsafe requests. It never stores the
session token in JavaScript-accessible storage.

## Alternatives considered

- **Better Auth or Auth.js.** Would provide a maintained auth surface, but adds
  a large dependency and its own schema and session model before the tenant and
  authorization design is settled. Revisit when the owner selects an identity
  provider.
- **External OIDC provider.** Attractive for enterprise SSO and MFA, but no
  provider, tenant mapping, or account-linking policy has been approved.
- **JWT access tokens.** Would add key management, revocation complexity, and
  token-storage questions without a measured need. Opaque server-side sessions
  are simpler to revoke.
- **Prisma for identity persistence.** The audit flagged Prisma version
  ambiguity and the tenant/RLS design is not settled. Hand-written SQL keeps the
  schema and transaction boundaries explicit for this stage. Revisit when the
  broader persistence strategy is approved.
- **Hard-coded development tokens.** Rejected. Tokens are generated, hashed, and
  exposed only behind an explicit development flag.

## Consequences

### Positive

- Sessions can be revoked immediately by deleting or revoking a row.
- No bearer token is readable by client-side JavaScript.
- CSRF, Origin, cookie, rate-limit, and enumeration behavior are testable with
  Supertest and Playwright.
- The identity schema is small and can be reviewed before tenant tables are
  added.
- The implementation does not lock the project into a vendor before D-09.

### Negative

- The project owns password policy, recovery, email delivery, MFA, and future
  account-linking work.
- Fixed-window rate limits are database-backed and not distributed across
  regions; a shared Redis or edge limiter may be needed at scale.
- Email verification and recovery are not usable in production until an email
  provider is connected. Development tokens are intentionally gated.
- MFA, passkeys, SSO, and administrative step-up authentication are not
  implemented.
- Sessions are not yet bound to a tenant or role. Stage 04 must add tenant
  membership and authorization without treating a client-supplied tenant ID as
  proof.

## Follow-up

- Owner decision D-09: keep this implementation, adopt Better Auth/Auth.js, or
  move to an external OIDC provider.
- Connect a transactional email provider and remove development token exposure
  from every non-development environment.
- Define MFA scope for platform administrators and Wiki owners.
- Decide cookie scope for `kuroha.org`, Wiki subdomains, and verified custom
  domains. Do not set a broad cookie domain until the tenant boundary is
  designed.
- Add a distributed rate limiter if the API runs more than one instance.
- Add session-binding and suspicious-login signals only after privacy review.
- Replace or extend `auth_events` with the platform audit pipeline when Stage 09
  or Stage 10 defines retention and access controls.
