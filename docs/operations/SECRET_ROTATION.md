# Secret Rotation Runbook

- Status: draft local runbook
- Date: 2026-12-05
- Scope: KUROHA application secrets and database credentials
- Constraint: no production secret values belong in git, chat logs, or tickets

This runbook describes how to rotate secrets without claiming that a production
secret manager exists. Before production, move secrets into an approved manager
and keep this procedure with the named owner.

## Inventory

| Secret | Used by | Rotation impact |
|---|---|---|
| `DATABASE_URL` / `KUROHA_APP_PASSWORD` | API, web, worker runtime DB access | New connections fail until all services use the new password; plan a restart window. |
| `MIGRATION_DATABASE_URL` / owner password | Migrations, provision, backup/restore scripts | Owner tasks fail until updated; keep separate from runtime role. |
| `BETTER_AUTH_SECRET` | Better Auth session/signing secret | Rotating invalidates existing signed auth state; expect users to sign in again. Schedule a maintenance window. |
| `CURSOR_HMAC_SECRET` | Platform/security-history pagination cursor signatures | Existing cursors become invalid; clients can restart from first page. |
| `CURSOR_HMAC_SECRET_PREVIOUS` | Cursor verification during rotation | Allows old cursors during a planned overlap; remove after the overlap. |
| `METRICS_TOKEN` | `/api/v1/metrics` bearer auth | Scrapers must be updated before the old token is removed. |
| `RESEND_API_KEY` | Transactional email delivery | Mail send fails until updated; verify a test email after rotation. |
| `OIDC_CLIENT_SECRET` | OIDC provider login (when configured) | OIDC sign-in fails until both sides match. |
| `PASSKEY_*` / `TRUSTED_ORIGINS` | WebAuthn/origin config | Not secrets, but changing them can break sign-in; treat as change-controlled config. |

## General rules

1. Create the replacement secret in the secret manager or deployment environment.
2. Never reuse a leaked value. If exposure is suspected, follow
   `docs/runbooks/leaked-secret.md` before normal rotation.
3. Prefer dual-secret or overlap windows where the code supports them.
4. Update staging first, run smoke checks, then production.
5. Record the rotation date, owner, and affected systems in the operations log.

## Cursor HMAC rotation

The API supports overlap:

1. Set `CURSOR_HMAC_SECRET_PREVIOUS=<current secret>`.
2. Set `CURSOR_HMAC_SECRET=<new random secret>`.
3. Deploy/restart API instances.
4. After clients have naturally refreshed cursors (or after an agreed short
   window), remove `CURSOR_HMAC_SECRET_PREVIOUS` and redeploy/restart.

Expected effect: old cursors remain valid only during the overlap.

## Database role password rotation

1. Generate a new strong password for `kuroha_app`.
2. Update the secret manager value used by `DATABASE_URL` for API/web.
3. Run `apps/api/scripts/provision-rls-roles.mjs` with the owner connection and
   `KUROHA_APP_PASSWORD=<new password>` in a controlled environment.
4. Restart API/web/worker processes.
5. Verify readiness, sign-in, and a protected API request.
6. Confirm the old password no longer works.

For the owner/migration role, rotate separately and update only
`MIGRATION_DATABASE_URL` consumers (migrate/provision/backup/restore jobs).

## Better Auth secret rotation

`BETTER_AUTH_SECRET` has no dual-secret support in the current setup.

1. Schedule a low-traffic window.
2. Replace the secret in the web environment.
3. Restart web.
4. Expect active sessions to require sign-in again.
5. Verify sign-in, password reset, TOTP/passkey, and step-up flows.

## Metrics token rotation

1. Add the new token to the scraper/monitor first.
2. Update `METRICS_TOKEN` on the API.
3. Restart/redeploy API.
4. Confirm `/api/v1/metrics` accepts the new token and rejects the old one.
5. Remove the old token from the scraper.

## Verification after any rotation

- [ ] Readiness endpoint is healthy.
- [ ] Sign-in works (and affected factor flows work when relevant).
- [ ] A protected API request succeeds.
- [ ] Metrics scrape succeeds with the new token.
- [ ] No secret value appears in logs, CI output, or git diff.
- [ ] Old credential is revoked/deleted.

## Production gaps

- No approved production secret manager is configured.
- No named owner/on-call rotation authority is recorded.
- No automated rotation schedule exists.
- Rotation has not been rehearsed in staging.
