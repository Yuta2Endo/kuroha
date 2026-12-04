# 13 — QA Strategy and Acceptance Criteria

## 1. Test layers

- Unit: domain rules, permissions, parsers, validators.
- Integration: repositories, database constraints, transactions, outbox, storage adapters.
- API: authentication, authorization, tenant scope, rate limits, error contracts.
- E2E: portal discovery, account flows, Wiki creation, article lifecycle, moderation.
- Security: IDOR, cross-tenant access, XSS, CSRF, SSRF, upload abuse, host spoofing.
- Accessibility: automated checks plus keyboard and screen-reader review.
- Performance: baseline and load tests for key journeys.
- Recovery: database and object restore drills.

## 2. Critical end-to-end scenarios

1. Anonymous visitor can discover public Wiki and published articles.
2. Anonymous visitor cannot access private Wiki or private snippets.
3. User creates a Wiki and becomes its owner.
4. Owner invites an editor and assigns a limited role.
5. Editor creates a draft and submits it for review.
6. Moderator requests changes; editor updates draft.
7. Authorized editor publishes a revision.
8. Reader sees the published revision and correct attribution.
9. User compares revisions and restores old content as a new revision.
10. User from Wiki A cannot read or mutate Wiki B resources by changing IDs.
11. Search, cache, media, exports, and jobs preserve tenant boundaries.
12. Domain ownership verification is required before host activation.
13. Suspended Wiki is not publicly accessible.
14. Audit log records privileged actions without leaking secrets.

## 3. Definition of Done

A stage is done only when:
- acceptance criteria pass;
- tests are added and pass;
- lint/typecheck/build pass as applicable;
- security and tenant impact are reviewed;
- documentation is updated;
- migrations have a recovery plan;
- report lists changed files, commands, results, limitations, and follow-ups;
- no unapproved deployment or production mutation occurred.

## 4. Release blockers

- Any confirmed cross-tenant data exposure.
- Unauthorized privilege escalation.
- Data loss or broken revision history.
- Unpatched critical security issue without approved mitigation.
- Failed backup restoration.
- Critical accessibility blocker in primary journeys.
- Production deployment cannot be rolled back or safely forward-fixed.
