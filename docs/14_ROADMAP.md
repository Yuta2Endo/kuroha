# 14 — Enterprise Delivery Roadmap

Stages are sequential gates. OpenCode must not proceed automatically.

## Stage 00 — Repository and product audit
- Inspect repo, branch, working tree, existing docs, dependencies, tests, CI, deployment.
- Identify existing implementation versus aspirational docs.
- Produce architecture and risk report.
- No code changes, package installs, migrations, or deployment.

**Gate:** owner reviews audit and approves baseline.

## Stage 01 — Foundation and design system
- Establish app boundaries and tooling only after audit.
- Implement design tokens, typography, themes, base components.
- Establish lint/typecheck/test/build baseline.
- Create responsive shell and portal skeleton.

**Gate:** visual tokens, accessible primitives, CI green.

## Stage 02 — Portal experience
- Header, hero/search shell, featured Wiki, categories, recent/trending sections.
- SEO metadata and loading/empty/error states.
- Use fixture data only in clearly marked development/demo mode.

**Gate:** portal responsive and no fabricated production metrics.

## Stage 03 — Identity and account security
- Registration/login/session/recovery according to approved identity architecture.
- User profile and preferences.
- Security and session tests.

**Gate:** auth threat model and E2E flows pass.

## Stage 04 — Tenant and domain foundation
- Wiki lifecycle, tenant context, host resolution.
- Role/permission model.
- Tenant isolation tests across API and data layer.

**Gate:** cross-tenant negative tests pass.

## Stage 05 — Wiki workspace and theming
- Wiki home, identity, navigation, settings, visibility.
- Theme configuration and validation.
- Subdomain routing in non-production environment.

**Gate:** multiple Wiki tenants operate independently.

## Stage 06 — Content engine
- Page model, editor, safe rendering, revisions, categories, tags.
- Draft/review/publish lifecycle.
- Restore and diff.

**Gate:** content lifecycle and revision integrity pass.

## Stage 07 — Media and search
- Upload lifecycle, scanning, transformations, access control.
- Search indexing, tenant-aware search, reindex tooling.

**Gate:** private content cannot leak through media or search.

## Stage 08 — Community and moderation
- Discussions, notifications, reports, moderation queues.
- Wiki-level moderation policies and audit records.

**Gate:** abuse and moderation scenarios pass.

## Stage 09 — Platform administration
- Tenant operations, support access, audit explorer, feature flags.
- Privileged workflows and break-glass controls.

**Gate:** access review and audit verification.

## Stage 10 — Enterprise operations
- CI/CD, staging/production hardening, observability, backups, restore drills.
- Load tests, capacity report, incident runbooks.

**Gate:** release readiness review.

## Stage 11 — Beta and stabilization
- Controlled beta, feedback, defect remediation, security review.
- Accessibility and performance improvements.

**Gate:** owner approves public launch.

## Stage 12 — Scale and advanced capabilities
- Extract services only where measured needs justify it.
- Advanced collaboration, integrations, import/export, optional commercial features only after separate approval.

**Gate:** separate product decision for each major capability.
