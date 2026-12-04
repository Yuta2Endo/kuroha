# Leaked secret

Use when a key, token, cookie secret, database credential, or provider credential
may be exposed.

## Identify

- Determine which secret leaked and where: repository, logs, build artifact,
  screenshot, chat, or a compromised host.
- Assume the secret is compromised until rotation is complete.
- Do not paste the secret into the incident ticket; use a fingerprint.

## Rotate

- `BETTER_AUTH_SECRET`: rotate the auth secret and invalidate sessions.
- `DATABASE_URL`: rotate the database password and update every service.
- `RESEND_API_KEY`: revoke the key in the provider and issue a new one.
- `METRICS_TOKEN`: rotate and redeploy the API.
- OIDC client secret: rotate in the identity provider and update the API/web.
- TLS/domain credentials: rotate through the provider and re-verify the domain.

## Verify

- Confirm old credentials no longer authenticate.
- Review audit and auth logs for use of the old secret.
- Verify the audit chain.
- Re-run `pnpm security:secrets` and a dependency audit.

## Follow-up

- Remove the secret from the source and history if it was committed.
- Add a detection rule or secret-scanning gate if the leak path was preventable.
- Record rotation time, actor, and affected environments.
