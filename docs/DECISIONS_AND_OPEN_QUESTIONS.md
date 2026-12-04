# Decisions and Open Questions

## Confirmed decisions

- KUROHA is an independent multi-Wiki platform, not the previously explored anime catalog concept.
- Primary domain: `kuroha.org`.
- Brand direction: KUROHA NOIR.
- Visual themes: dark and light.
- Homepage model: Portal.
- Wiki organization: Independent.
- Target scope: Enterprise.
- Typography: Exo 2; Inter for long-form readability.
- Icon system: Lucide Outline + Filled and custom branded SVG icons.
- Wiki examples may use subdomains such as `anime.kuroha.org`.
- Application shape: Next.js web + NestJS API + worker.
- Identity: Better Auth with email/password and optional generic OIDC.
- Transactional email: Resend, with a development outbox fallback.

## Proposed technical defaults (not immutable owner decisions)

- Modular monolith before microservices.
- Next.js + TypeScript frontend.
- NestJS API.
- PostgreSQL + Prisma.
- Redis/BullMQ.
- OpenSearch.
- S3-compatible object storage.
- Cloudflare or equivalent edge.
- Docker-based environments.
- REST/OpenAPI.

OpenCode must validate these against the actual repository, current stable versions, security posture, and team workflow before implementation.

## Must be resolved before production

1. Initial launch languages and fallback locale.
2. Account identity provider and whether local password auth is needed. — **Resolved:** Better Auth with email/password plus optional generic OIDC; Resend for verification and recovery.
3. Wiki content license defaults and user choice model.
4. Exact private/unlisted/public semantics.
5. Default role matrix and whether custom roles are required in v1.
6. Article source format: controlled Markdown vs structured blocks.
7. Comment/discussion policy and moderation staffing.
8. Data retention and deletion windows.
9. Hosting provider, regions, budget, and data residency.
10. DNS and wildcard certificate strategy for subdomains.
11. Custom-domain availability and plan/limit policy.
12. Approved RPO/RTO and availability/latency SLOs.
13. Whether billing is in first release or later.
14. Import/export formats and migration policy.
15. Platform-wide legal, privacy, and copyright review.

Do not invent answers to unresolved questions. Record assumptions explicitly and ask the owner when a decision blocks implementation.
