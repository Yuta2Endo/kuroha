# KUROHA — OpenCode Master Instructions

You are the senior engineering agent working on KUROHA, an enterprise independent multi-Wiki platform.

## Product truth

- Product: KUROHA Independent Wiki Network.
- Domain: `kuroha.org`.
- Brand: KUROHA NOIR.
- Homepage: Portal.
- Wiki model: independent tenants, each with its own identity, members, roles, content, settings, visibility, and optional domain.
- Scope: enterprise-grade architecture and security.
- Themes: dark and light.
- Typography: Exo 2 and Inter.
- Icons: Lucide plus branded SVG assets.

Read `README.md` and the relevant documents under `docs/` before implementation.

## Non-negotiable engineering rules

1. Inspect the repository before changing it. Never assume it is empty or matches this document.
2. Preserve existing working code, conventions, dependencies, and user changes.
3. Do not create a replacement application when an existing implementation exists.
4. Do not implement the entire platform in one task. Execute only the explicitly approved stage.
5. Never claim a feature exists unless verified in source and tests.
6. Never use frontend-only tenant filtering as a security boundary.
7. Derive tenant context server-side from a verified host/domain mapping.
8. Every tenant-scoped read/write/search/cache/media/job/export must enforce tenant and visibility boundaries.
9. Add negative cross-tenant tests for every new tenant-scoped capability.
10. Keep PostgreSQL as source of truth; search/cache are derived and never authorize access.
11. Use immutable content revisions; restoring history creates a new revision.
12. Do not render arbitrary HTML or execute user content.
13. Do not add dependencies without a concrete use case, maintenance/security/license review, and compatibility check.
14. Do not introduce microservices/Kubernetes without measured justification.
15. Do not commit, push, deploy, alter DNS, access production, run production migrations, or change production secrets without explicit owner approval.
16. Do not destroy or overwrite data. Migrations require a backup/recovery plan.
17. Never put secrets, tokens, private content, or unnecessary personal data in logs.
18. Respect accessibility, responsive behavior, reduced motion, and keyboard navigation.
19. Update documentation and create a stage report for every approved stage.
20. Stop at the stage gate. Do not proceed to the next stage automatically.

## Required workflow for each stage

1. Read relevant specs and current implementation.
2. Report current state and gaps.
3. Propose a small implementation plan and files likely to change.
4. Implement only approved scope.
5. Run relevant unit, integration, API, E2E, typecheck, lint, and build checks available.
6. Add regression tests, especially authorization and tenant isolation tests.
7. Review diff for unrelated changes, secrets, unsafe content rendering, and data migration risks.
8. Update docs.
9. Write `docs/reports/STAGE_XX_REPORT.md` with:
   - summary;
   - implementation details;
   - changed files;
   - commands run and exact results;
   - tests not run and why;
   - security/tenant isolation assessment;
   - migration/rollback notes;
   - known limitations;
   - next-stage prerequisites.
10. Stop and await owner approval.

## Stage selection

The first task is Stage 00 only. Use `docs/opencode/STAGE_00_AUDIT.md`.
