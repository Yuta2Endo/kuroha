# ADR 0004: Better Auth, Resend, and optional generic OIDC

- **Status:** Accepted; implemented locally in Stage 03
- **Date:** 2026-12-04
- **Owners:** Project owner
- **Supersedes:** `docs/adr/0003-identity-and-sessions.md`
- **Related:** `docs/03_SYSTEM_ARCHITECTURE.md`, `docs/05_DATA_MODEL.md`,
  `docs/06_API_CONTRACT.md`, `docs/07_SECURITY_AND_PRIVACY.md`,
  `docs/reports/STAGE_03_REPORT.md`

## Context

Stage 03 first implemented a first-party identity service inside the NestJS API.
After review, the owner resolved D-09 in favour of Better Auth, asked for OIDC
support, and selected Resend for transactional email. The existing custom
identity code was small and local-only, so replacing it was safer than extending
two parallel identity implementations.

Better Auth 1.7.29 is ESM-only and its Node/Express handler does not support
CommonJS. The API is a CommonJS NestJS 11 service. The web application is a
Next.js 16 App Router application and already runs as an ESM Node process.

## Decision

1. **Host Better Auth in the Next.js application.**
   - `apps/web/lib/auth.ts` owns the Better Auth configuration.
   - `apps/web/app/api/auth/[...all]/route.ts` exposes the Better Auth handler
     through `toNextJsHandler`.
   - Browser clients use `createAuthClient` from `better-auth/react`.
2. **Keep the NestJS API as the authorization boundary for product APIs.**
   - `SessionGuard` forwards the incoming cookie to the Better Auth
     `/get-session` endpoint and accepts only a valid returned session.
   - The API never trusts a client-supplied user, session, or tenant identifier.
   - `GET /api/v1/users/me` maps the Better Auth user to the shared `PublicUser`
     contract.
3. **Use PostgreSQL as the identity source of truth.**
   - `apps/api/db/migrations/002_better_auth.sql` creates `user`, `session`,
     `account`, `verification`, and `rateLimit`.
   - A one-off generator at `apps/web/scripts/generate-auth-schema.mjs` produced
     the SQL from Better Auth 1.7.29 and is kept for reproducibility.
   - The Stage 03 custom tables remain in migration `001_identity.sql` for
     history. No production data existed, so no user migration was required.
4. **Use email/password credentials with Argon2id.**
   - Better Auth's `emailAndPassword` is enabled with a 12-character minimum and
     a 128-character maximum.
   - Password hashing uses `@node-rs/argon2` with 19 MiB memory, 2 iterations,
     one lane, and a 32-byte output.
   - `requireEmailVerification` is enabled.
5. **Use Resend, with a development outbox fallback.**
   - `apps/web/lib/email.ts` sends verification and recovery email through
     Resend when `RESEND_API_KEY` is set.
   - Without a key, `apps/web/lib/dev-outbox.ts` captures the message; the
     development-only `/dev/outbox` page and `/api/dev/outbox` endpoint expose it
     when `AUTH_DEV_EXPOSE_TOKENS=true`.
   - Sending is deliberately not awaited inside the auth request, so email
     latency does not become an account-enumeration timing signal.
   - The HTML body escapes interpolated values.
6. **Make generic OIDC optional and environment-gated.**
   - `genericOAuth` is enabled only when `OIDC_CLIENT_ID`,
     `OIDC_CLIENT_SECRET`, and `OIDC_DISCOVERY_URL` are all present.
   - PKCE and the standard `openid email profile` scopes are used.
   - The login form shows the SSO button only when
     `NEXT_PUBLIC_OIDC_ENABLED=true`.
7. **Keep session cookies first-party and host-scoped by default.**
   - Better Auth session cookies are HttpOnly and `SameSite=Lax`.
   - `COOKIE_DOMAIN` is optional and is not set locally. Cross-subdomain and
     custom-domain cookie scope remains a Stage 04 decision.
   - `trustedOrigins` contains the app URL, Better Auth URL, and any explicitly
     configured `TRUSTED_ORIGINS`.

## Consequences

### Positive

- One maintained identity implementation instead of custom session, CSRF,
  recovery, and verification code.
- Standard Better Auth schema and client APIs.
- Email/password, verification, recovery, session listing, revocation, and
  profile updates work end to end in Playwright.
- OIDC is available without forcing a provider on local development.
- The API keeps a single authorization choke point for future tenant and Wiki
  routes.

### Costs and risks

- Authentication depends on the web process being reachable from the API. If the
  web auth endpoint is down, product APIs reject requests as unavailable.
- Better Auth is ESM-only; the API remains CommonJS and cannot host the handler
  without a larger module-system change.
- Production cross-origin cookies require either a shared parent-domain cookie
  or a same-origin reverse proxy. This is not solved in Stage 03.
- Resend has not been exercised with a verified sender or API key.
- Generic OIDC has not been exercised against a live identity provider.
- Better Auth's rate limiter uses the `rateLimit` table; distributed deployments
  must ensure all instances share the database.
- MFA, passkeys, account deletion, and data export remain future work.

## Alternatives considered

- **Keep custom auth and add only OIDC/Resend:** rejected because the owner
  explicitly selected Better Auth and two identity implementations would drift.
- **Host Better Auth in NestJS with dynamic ESM imports:** rejected for now
  because of body-parser ordering, ESM/CommonJS friction, and extra test
  complexity.
- **Use Auth.js/NextAuth:** rejected because Better Auth was the owner's choice
  and provides the required email/password, OIDC, session, and rate-limit
  primitives in one package.
- **JWT access tokens for API calls:** deferred. The current introspection guard
  is simpler and easier to revoke. A JWT/JWKS design can be revisited if API
  latency or service separation requires it.

## Follow-ups

1. Configure a verified Resend sender and test delivery in a staging environment.
2. Choose and test a real OIDC provider, including callback and logout URLs.
3. Decide the production cookie/proxy model before enabling custom domains.
4. Add MFA for administrators and Wiki owners before production.
5. Add account deletion/export and audit retention.
6. Revisit API session introspection latency if it becomes measurable.
