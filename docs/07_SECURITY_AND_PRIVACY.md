# 07 — Security and Privacy Requirements

## 1. Threat model

Protect against:
- cross-tenant data disclosure or modification;
- IDOR and broken object-level authorization;
- account takeover and session theft;
- stored/reflected XSS in article content and comments;
- CSRF where cookie-based auth is used;
- SSRF through URL previews or embeds;
- malicious uploads and parser abuse;
- search/cache leakage;
- domain takeover and host-header injection;
- spam, scraping, brute force, and denial of service;
- privilege escalation through role or invitation workflows;
- secret leakage in logs, source maps, or client bundles.

## 2. Mandatory controls

- Deny-by-default server-side authorization.
- Tenant isolation at every data access boundary.
- Secure, HttpOnly, SameSite cookies when cookie sessions are selected.
- CSRF protection appropriate to the auth model.
- Strong password hashing if local passwords are used; prefer a maintained identity provider where appropriate.
- MFA support for platform administrators and Wiki owners/admins.
- Session rotation, revocation, expiry, and suspicious-login controls.
- Rate limits for login, registration, recovery, search, uploads, and write endpoints.
- Strict content security policy, output encoding, and sanitized rich text.
- Upload allowlists, size limits, MIME sniffing, malware scanning, and safe image processing.
- SSRF-safe URL fetcher with private/link-local address blocking and redirect revalidation.
- Secrets manager/environment injection; never commit secrets.
- Dependency and container vulnerability scanning.
- Audit trails for privileged actions.
- Encryption in transit and managed encryption at rest.
- Backups protected from ordinary application credentials.

## 3. Content safety

Article source is untrusted input. Use a defined content format and sanitizer. Do not render arbitrary HTML or execute user scripts. Restrict embeds to an allowlist and render through safe providers. Code blocks are inert text.

## 4. Privacy

- Collect only data required for product operation, security, and explicitly described analytics.
- Define retention periods for sessions, audit data, reports, deleted content, and backups.
- Provide account data export and deletion request workflows.
- Do not expose private Wiki names, member lists, page titles, search snippets, or media in public feeds.
- Analytics should be privacy-aware and configurable.
- Document legal basis, controller/processor roles, and jurisdictional obligations with qualified counsel before launch.

## 5. Security verification gates

Before public beta:
- tenant isolation test suite passes;
- authorization matrix reviewed;
- dependency/container scans reviewed;
- upload and content sanitizer tests pass;
- rate limiting and abuse controls verified;
- backup restore tested;
- security headers verified;
- incident response and key rotation procedures documented.

Before enterprise production:
- independent penetration test;
- threat model review;
- disaster recovery exercise;
- privileged access review;
- documented vulnerability disclosure process.
