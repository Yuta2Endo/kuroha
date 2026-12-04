# 01 — Product Requirements Document

## 1. Vision

KUROHA is an independent Wiki network: a central portal for discovering knowledge and a platform for creating independently governed encyclopedias.

**Tagline:** Knowledge Without Boundaries.

The portal is the shared entry point. A Wiki is an independently branded and administered knowledge space. The platform supplies identity, infrastructure, discovery, security, and community primitives without forcing every Wiki to look or operate identically.

## 2. Product principles

1. **Independence:** each Wiki owns its content, members, rules, appearance, and governance.
2. **Isolation:** tenant data must never leak across Wiki boundaries.
3. **Discoverability:** public Wiki content can be indexed and discovered through KUROHA.
4. **Editorial integrity:** every article has revision history, attribution, and moderation controls.
5. **User agency:** Wiki owners can configure visibility, membership, branding, and permissions.
6. **Accessibility:** core flows work with keyboard, screen readers, reduced motion, and mobile touch.
7. **Operational honesty:** dashboards distinguish measured metrics from estimates and never fabricate activity.
8. **Progressive scale:** start with a modular architecture; extract services only when measurable needs justify it.

## 3. Audiences and roles

### Platform roles
- Anonymous visitor
- Registered user
- Platform support operator
- Platform moderator
- Platform administrator
- Security/audit operator

### Wiki roles
- Owner
- Wiki administrator
- Editor
- Contributor
- Moderator
- Reader/member
- Guest/anonymous visitor

A user may have different roles in different Wiki spaces. Platform-wide roles must not automatically grant content access inside a private Wiki unless an explicit audited support procedure authorizes it.

## 4. Core product areas

### A. Portal (`kuroha.org`)
- Global search across public Wiki spaces and published articles.
- Featured and trending Wiki spaces.
- Category and topic exploration.
- Recently updated public articles.
- New and notable Wiki spaces.
- Community activity with privacy-aware aggregation.
- Create Wiki entry point.
- Platform announcements and help/documentation.

### B. Wiki workspace
- Wiki home page and custom navigation.
- Article pages with table of contents.
- Category, tag, and namespace management.
- Search scoped to the current Wiki.
- Article creation and editing.
- Revision history and diff.
- Draft, review, publish, archive, and restore lifecycle.
- Wiki-specific members, roles, permissions, and moderation.
- Wiki settings, branding, domains, and visibility.

### C. Accounts
- Registration, sign-in, sign-out, session management.
- Email verification and recovery flows.
- Profile, avatar, display name, locale, preferences.
- Notification preferences.
- Account security and active sessions.
- Export and deletion request workflows subject to retention/legal requirements.

### D. Community
- Article discussions and talk pages.
- Comments where enabled by Wiki policy.
- Notifications and mentions.
- Reports and moderation queue.
- Contribution history and user reputation signals (not a universal trust score).
- Blocking, muting, and anti-abuse controls.

### E. Platform administration
- Tenant lifecycle and domain verification.
- User support and abuse response.
- Platform moderation and legal request workflow.
- System health, audit logs, feature flags.
- Usage limits and plan-ready entitlements.
- Billing-ready design, but no payment processor or commercial plan assumptions until approved.

## 5. Functional requirements

IDs are stable references for implementation and tests.

### Portal
- FR-PORTAL-001: render a branded portal homepage at `kuroha.org`.
- FR-PORTAL-002: show only public and published Wiki/article content to anonymous users.
- FR-PORTAL-003: provide global search with result types Wiki, article, category, and user where public.
- FR-PORTAL-004: support pagination or cursor-based loading for discovery feeds.
- FR-PORTAL-005: empty, loading, error, and unavailable states must be designed.

### Wiki creation and lifecycle
- FR-WIKI-001: authenticated users can create a Wiki if platform policy and limits permit.
- FR-WIKI-002: every Wiki receives an immutable internal ID and unique slug.
- FR-WIKI-003: Wiki can be public, unlisted, or private.
- FR-WIKI-004: Wiki owner can transfer ownership through a verified workflow.
- FR-WIKI-005: Wiki can be suspended or archived by authorized actors with an audit reason.
- FR-WIKI-006: deletion is soft-delete first, with documented retention and recovery windows.

### Content
- FR-CONTENT-001: articles support title, slug, body, summary, categories, tags, language, status, author, timestamps.
- FR-CONTENT-002: published article changes create immutable revisions.
- FR-CONTENT-003: users can compare revisions and restore a previous revision if authorized.
- FR-CONTENT-004: editor supports headings, paragraphs, links, lists, tables, quotes, code, images, captions, and references.
- FR-CONTENT-005: embeds and uploads are allowlisted and sanitized.
- FR-CONTENT-006: drafts are private to authorized Wiki members.
- FR-CONTENT-007: publication follows Wiki-configured permissions and optional review workflow.

### Identity and access
- FR-IAM-001: all protected actions require server-side authorization.
- FR-IAM-002: every Wiki-scoped resource is authorized against its tenant.
- FR-IAM-003: role and permission changes are audited.
- FR-IAM-004: private Wiki access is invitation or membership controlled.
- FR-IAM-005: account recovery and session revocation are supported.

### Community and moderation
- FR-COMM-001: discussions can be enabled or disabled per Wiki.
- FR-COMM-002: users can report content and accounts.
- FR-COMM-003: moderators can hide, lock, restore, or escalate content according to permissions.
- FR-COMM-004: moderation actions require reason codes and audit records.
- FR-COMM-005: notifications respect user preferences and privacy settings.

### Platform operations
- FR-OPS-001: platform operators can view tenant status and operational metrics.
- FR-OPS-002: privileged support access is time-bound, reasoned, and audited.
- FR-OPS-003: feature flags can target platform, tenant, or cohort.
- FR-OPS-004: data export and deletion workflows are trackable.

## 6. Non-functional requirements

- NFR-SEC-001: deny-by-default authorization.
- NFR-SEC-002: tenant isolation tested at API, query, search, cache, storage, and background-job boundaries.
- NFR-REL-001: backups and tested restoration procedures.
- NFR-PERF-001: performance budgets must be measured and agreed after baseline deployment; do not invent production SLOs before workload discovery.
- NFR-SCALE-001: stateless web/API instances where practical; horizontal scaling supported.
- NFR-OBS-001: structured logs, metrics, traces, and actionable alerts.
- NFR-A11Y-001: target WCAG 2.2 AA for core journeys.
- NFR-I18N-001: locale-aware UI and content language metadata; initial supported locales must be confirmed.
- NFR-SEO-001: canonical URLs, sitemap strategy, robots policy, Open Graph, and structured metadata for public pages.
- NFR-DATA-001: schema migrations are reversible where practical and always have a tested recovery plan.

## 7. Out of scope until explicitly approved

- Native mobile applications.
- Real-time collaborative editing with simultaneous cursor presence.
- Paid subscriptions, payouts, or marketplace.
- AI-generated article publication without human review.
- Importing or scraping third-party copyrighted encyclopedias.
- Arbitrary executable plugins or user-supplied server code.
- Guaranteed unlimited storage or traffic.

## 8. Success measures

Instrument and report:
- Wiki creation completion rate.
- First article published rate.
- Weekly active contributors.
- Article revision and review throughput.
- Search success and zero-result rate.
- Public content freshness.
- Moderation response time.
- Tenant isolation/security test coverage.
- Availability and latency against owner-approved SLOs.

Do not optimize for raw page views alone.
