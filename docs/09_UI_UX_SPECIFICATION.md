# 09 — UI/UX Specification

## 1. Portal desktop

- Header with KUROHA mark, primary nav, global search, theme toggle, account.
- Hero with concise value proposition and prominent search.
- Featured Wiki grid.
- Category explorer.
- Trending and recently updated articles.
- Community activity and create-Wiki CTA.
- Footer with product/help/legal links.

## 2. Portal mobile

- Compact header and accessible menu.
- Search remains prominent and easy to reach.
- Cards stack vertically or use controlled horizontal carousels.
- No hover-only actions.
- Touch targets should meet WCAG 2.2 target-size guidance.
- Avoid horizontal page overflow.
- Respect safe areas in PWA/mobile browser contexts.

## 3. Wiki home

- Strong Wiki identity.
- Short description and clear navigation.
- Featured/important articles.
- Categories and recent changes.
- Membership or contribution CTA according to Wiki visibility.
- Do not reveal private activity to unauthorized visitors.

## 4. Article reading

- Clear title, summary, author/contributors, updated date.
- Article body with comfortable line length and hierarchy.
- Sticky or collapsible table of contents on long pages.
- References, citations, media captions, and related articles.
- Actions visible according to permissions.
- Print-friendly layout and copy-link action.
- Report action must be accessible without clutter.

## 5. Editor

- Distraction-minimized editing canvas.
- Save draft, preview, submit for review, publish depending on role.
- Autosave with explicit saved/unsaved/error state.
- Revision summary field.
- Preview must use same safe rendering pipeline as published content.
- Warn before navigation if unsaved changes exist.
- Keyboard shortcuts must be discoverable and non-conflicting.
- Mobile editing must remain usable; advanced toolbar may collapse.

## 6. Admin and moderation

- Clear tenant identity and current role.
- Overview of pending review, reports, recent changes, member activity.
- Member/role management with confirmation for privilege escalation.
- Moderation queue with filters, reason codes, and audit history.
- Destructive actions require confirmation and explain consequences.
- Bulk actions require explicit selection and a summary.

## 7. Responsive breakpoints

Use project-wide breakpoints from Tailwind configuration. Design and test at narrow mobile, standard mobile, tablet, laptop, and wide desktop widths. Breakpoint values are implementation details to confirm in the repo.

## 8. Accessibility

- WCAG 2.2 AA target for critical flows.
- Semantic landmarks and heading order.
- Keyboard-accessible menus, editor, dialogs, tables.
- Focus trapping and focus restoration for modal surfaces.
- Accessible labels and error associations.
- Color is never the only status indicator.
- Reduced-motion support.
- Screen-reader announcements for async save, upload, and moderation actions.

## 9. Required states

Every data-driven screen must cover:
- loading;
- empty;
- populated;
- validation error;
- permission denied;
- not found;
- network/server error;
- offline/degraded state where applicable;
- suspended/deleted tenant state.
