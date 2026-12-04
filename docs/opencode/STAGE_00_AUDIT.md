# OpenCode — STAGE 00: Repository and Architecture Audit

## Objective

Establish the real state of the KUROHA repository before any implementation. This stage is read-only.

## Tasks

1. Record current branch, HEAD commit, working tree status, remotes, and repository root.
2. Read README, docs, architecture notes, environment examples, package manifests, lockfiles, CI workflows, Docker files, and deployment scripts.
3. Inventory applications, packages, modules, routes, database schemas, migrations, tests, and generated artifacts.
4. Identify current frontend/backend/database/auth/search/storage/queue/observability technologies.
5. Inventory installed dependencies; flag outdated, vulnerable, duplicated, unmaintained, or unnecessary packages. Do not install or update packages.
6. Map existing features to `docs/01_PRODUCT_REQUIREMENTS.md`.
7. Assess whether the proposed stack matches the actual codebase. Do not rewrite merely to match the proposal.
8. Inspect tenancy implementation, if any: tenant resolution, database isolation, authorization, search, cache, media, background jobs, logs, exports.
9. Review auth/session model and identify account-security gaps without changing auth.
10. Review CI, staging/production deployment, backups, restore evidence, monitoring, and rollback.
11. Establish test/build baseline using safe commands that do not mutate production or overwrite user data.
12. Identify blockers, risks, architectural decisions, and open questions.

## Prohibited actions

- No code edits.
- No dependency installation or upgrades.
- No schema or migration changes.
- No DNS, cloud, production, or secret changes.
- No commits, pushes, deployments, or destructive commands.
- Do not run scripts whose effects are unclear.

## Deliverables

Create:
- `docs/reports/STAGE_00_AUDIT_REPORT.md`
- `docs/reports/REPOSITORY_INVENTORY.md`
- `docs/reports/ARCHITECTURE_GAP_ANALYSIS.md`
- `docs/reports/SECURITY_AND_TENANCY_AUDIT.md`
- `docs/reports/DEPENDENCY_AND_TOOLING_AUDIT.md`

Each finding must be classified as:
- VERIFIED — proven from source/config/test/output;
- INFERRED — reasoned but not directly proven;
- UNKNOWN — requires owner/environment access.

Include exact file paths and evidence. Do not invent test results.

## Exit gate

Stop after reports. Present:
- current architecture;
- what already exists and should be preserved;
- critical security/tenant gaps;
- recommended implementation sequence;
- decisions requiring owner input;
- exact safe next step.

Wait for explicit owner approval before Stage 01.
