# Accessibility Audit

- Date: 2026-12-04
- Scope: local beta surfaces
- Status: automated checks pass; a manual assistive-technology audit has **not**
  been performed and remains a production blocker

Automated axe checks are necessary but not sufficient. This document records what
was verified automatically, what was checked manually in the browser, and what
still requires a person using a keyboard, screen reader, zoom, and reduced
motion.

## Automated coverage

`apps/web/e2e/helpers.ts` runs axe with WCAG 2.0, 2.1, and 2.2 A/AA tags and
fails on `critical` or `serious` violations.

Covered by Playwright:

- portal home and theme toggle;
- login and registration pages;
- category and Wiki preview pages;
- discovery pagination;
- the beta feedback page;
- Wiki creation and public Wiki routes;
- account, content, media, community, moderation, and platform denial flows.

Latest local result: 39 passed, 1 intentionally skipped. No critical or serious
axe violations.

The standalone `scripts/axe-audit.mjs` audit (`pnpm audit:a11y`) covers nine
public routes in both themes and runs in CI via
`.github/workflows/accessibility.yml`.

`apps/web/e2e/keyboard.spec.ts` adds keyboard-only checks:

- the skip link is the first tab stop and moves focus to `#main-content`;
- the command palette opens with `Ctrl+K`, moves the active option with arrow
  keys, and closes with `Escape`;
- the mobile menu opens with `Enter`, closes with `Escape`, and restores focus
  to its trigger.

Automated axe does **not** detect: focus order problems, misleading reading
order, keyboard traps in custom widgets, screen-reader announcements after
dynamic updates, insufficient time limits, or content that only makes sense
visually.

## Manual checks performed

- Visible focus rings are present on links, buttons, inputs, and menu controls
  through shared design-system styles.
- A skip link targets `#main-content`.
- The mobile menu opens and closes with a button and restores focus.
- Forms use visible labels and hint text; errors are rendered next to fields.
- `prefers-reduced-motion` is honoured by the design system.
- The portal has no horizontal overflow at 360 px in the E2E check.

These are code and browser observations, not a substitute for assistive
technology testing.

## Required manual audit before launch

For each primary journey (register, verify, sign in, recover, create Wiki,
publish, read, search, upload, comment, moderate, give feedback):

1. Complete the journey using only the keyboard. Record tab order, traps, and
   whether focus is visible at every step.
2. Repeat with a screen reader (NVDA on Windows, VoiceOver on macOS, or Orca on
   Linux). Record announcements for errors, success messages, dialogs, and
   dynamic content.
3. Zoom the browser to 200% and 400%, and test at 320 px width. Check reflow and
   clipping.
4. Enable reduced motion and confirm no essential information depends on motion.
5. Check colour contrast for text and focus indicators with a contrast tool,
   beyond axe's automated sample.
6. Test with Windows High Contrast / forced colours.
7. Record findings with severity, page, steps, and expected behaviour.

## Known gaps to verify manually

- The account security section now includes a two-factor enrolment flow with
  manual secret entry and backup codes; screen-reader wording has not been
  tested with a real device.
- The platform feedback queue uses expandable items; keyboard operation is
  implemented but not screen-reader tested.
- Live regions for async feedback and triage notices should be confirmed.
- The Markdown article view and revision diff need a reading-order review.

## Exit criteria

- No critical or serious manual finding in a primary journey.
- All findings have an owner and a fix or an accepted, documented exception.
- The audit is repeated after the fixes on the target environment.
