# Runbooks

Operational procedures for KUROHA. These are local/staging procedures; production
targets, RPO, RTO, paging, and escalation contacts require owner approval before
they are treated as commitments.

| Runbook | Use when |
|---|---|
| [database-restore.md](database-restore.md) | Data loss, corruption, failed migration, or restore drill |
| [compromised-account.md](compromised-account.md) | Suspicious session, stolen credential, or platform-staff compromise |
| [leaked-secret.md](leaked-secret.md) | A key, token, cookie secret, or database credential may be exposed |
| [tenant-suspension.md](tenant-suspension.md) | Abuse, billing, security, or owner-requested tenant suspension |
| [domain-tls-failure.md](domain-tls-failure.md) | Custom domain verification or certificate failure |
| [search-index-rebuild.md](search-index-rebuild.md) | Search backlog, stale results, or unsafe projection |
| [queue-poison.md](queue-poison.md) | A background job repeatedly fails or blocks a queue |
| [incident-communication.md](incident-communication.md) | Any incident that needs status updates |
| [alerting-and-on-call.md](alerting-and-on-call.md) | An alert fires, paging is missing, or on-call ownership must be defined |
| [rollback-forward-fix.md](rollback-forward-fix.md) | A release must be rolled back or repaired forward |

General rules:

- Preserve evidence before changing data or deleting logs.
- Prefer forward fixes over destructive rollbacks.
- Record decisions, timestamps, actors, and affected tenants in the incident log.
- Never copy production secrets into local or preview environments.
- Verify the audit chain after privileged incident actions.
