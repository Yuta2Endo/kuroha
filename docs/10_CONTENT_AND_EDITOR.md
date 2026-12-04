# 10 — Content Model, Editor, and Publishing

## 1. Content lifecycle

`draft → review_pending → published → archived`

Optional transitions:
- draft → deleted_pending;
- review_pending → changes_requested;
- published → locked;
- archived → restored.

All transitions are permission-checked and audited. A published revision is immutable. Editing a published page creates a new revision.

## 2. Editor format

Select a structured, safe content representation during implementation audit. Candidate: Markdown with a controlled extension set or a structured block document. The choice must support:
- stable round-trip editing;
- safe rendering;
- tables, code, links, media, references;
- future import/export;
- revision diffs;
- localization metadata.

Do not store only rendered HTML as the source of truth.

## 3. Sanitization

- No arbitrary scripts, event handlers, inline executable HTML, or unsafe URL schemes.
- Validate links and embeds.
- Escape code blocks.
- Sanitize both server-rendered and client-rendered paths.
- Keep parser and sanitizer versions pinned and tested.
- Protect against deeply nested/oversized documents and parser denial of service.

## 4. Revisions

Each revision records:
- page and Wiki IDs;
- revision number;
- source content;
- author;
- edit summary;
- timestamp;
- moderation/review state;
- optional parent revision reference.

Revision restore creates a new revision based on historical content; it does not rewrite history.

## 5. Media

Upload lifecycle:
1. authorize upload intent;
2. issue short-lived scoped upload target;
3. validate completion and ownership;
4. inspect actual file type and size;
5. malware scan where supported;
6. transform images in isolated worker;
7. publish only after validation;
8. deliver via controlled CDN/object access policy.

Private Wiki media must not become public merely because the object URL is known.

## 6. Attribution and licensing

Provide Wiki-level content license metadata and author attribution. The platform must not silently impose a license on user content without explicit terms. Provide copyright complaint and counter-notice workflows after legal review.

## 7. Stage 07 implementation note

Media upload intents, raw byte upload, signature checks, sharp WebP normalization, thumbnails, and tenant-checked delivery are implemented in `apps/api/src/media` and `apps/web/app/api/media`. The editor inserts sanitized Markdown image links. Local filesystem storage is a Stage 07 boundary implementation, not the production object-storage/CDN design; real antivirus scanning remains a follow-up. See `docs/adr/0008-media-and-search.md`.
