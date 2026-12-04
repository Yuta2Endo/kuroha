# KUROHA — Stage Prompt Template

**Stage:** [ID and name]  
**Approved scope:** [exact scope]  
**Out of scope:** [explicit exclusions]

## Instructions

- Follow `docs/opencode/MASTER_PROMPT.md`.
- Read the previous stage report and relevant product specifications.
- Verify the repository state and working tree before changes.
- Describe current implementation and proposed changes before editing.
- Implement only this stage.
- Preserve all unrelated code and user changes.
- Add tests for normal, failure, permission-denied, and cross-tenant cases.
- Update relevant documentation.
- Do not deploy, commit, push, or run production migrations without explicit approval.

## Acceptance criteria

[List objective, testable criteria.]

## Verification

Run the repository's actual commands for:
- formatting/lint;
- typecheck;
- unit tests;
- integration/API tests;
- E2E tests relevant to the stage;
- production build.

Do not invent command names. Inspect package scripts and CI first.

## Report

Create `docs/reports/STAGE_[ID]_REPORT.md` containing:
- scope and outcome;
- changed files;
- implementation notes;
- exact commands and results;
- tests not run;
- security and tenant-isolation review;
- migration/rollback notes;
- remaining issues;
- next-stage prerequisites.

Stop after the report and wait for approval.
