# 08 — KUROHA NOIR Design System

## 1. Brand

**Name:** KUROHA  
**Direction:** KUROHA NOIR  
**Tagline:** Knowledge Without Boundaries.  
**Personality:** precise, calm, editorial, intelligent, premium, quietly Japanese-inspired.

Japanese influence must be subtle: disciplined spacing, restrained composition, asymmetry used intentionally, and a minimal branded mark. Avoid clichés, excessive kanji decoration, neon cyberpunk, ornamental overload, and decorative red everywhere.

## 2. Color tokens

### Dark theme
| Token | Hex | Use |
|---|---|---|
| `--bg` | `#0B0B0F` | page background |
| `--surface-1` | `#121218` | primary surface |
| `--surface-2` | `#17171D` | cards/panels |
| `--surface-3` | `#22222A` | elevated controls |
| `--border` | `#303039` | subtle separators |
| `--text` | `#F4F2F0` | primary text |
| `--text-muted` | `#A5A3AC` | secondary text |
| `--text-subtle` | `#777680` | tertiary text |
| `--accent` | `#C6283D` | primary brand accent |
| `--accent-hover` | `#D83A50` | hover/focus |
| `--success` | `#3A9B70` | success |
| `--warning` | `#D39A42` | warning |
| `--danger` | `#D64B55` | destructive/error |

### Light theme
| Token | Hex | Use |
|---|---|---|
| `--bg` | `#F4F2F0` | page background |
| `--surface-1` | `#FFFFFF` | primary surface |
| `--surface-2` | `#F8F7F6` | cards/panels |
| `--surface-3` | `#EEECEB` | elevated controls |
| `--border` | `#DEDAD8` | separators |
| `--text` | `#17171D` | primary text |
| `--text-muted` | `#66636A` | secondary text |
| `--text-subtle` | `#85818A` | tertiary text |
| `--accent` | `#B51F35` | primary brand accent |
| `--accent-hover` | `#94182B` | hover/focus |

Color contrast must be verified for actual component pairs; tokens alone do not guarantee WCAG compliance.

## 3. Typography

- Exo 2: brand wordmark where licensed asset permits, headings, navigation, UI labels.
- Inter: article body, long-form reading, tables, dense metadata.
- Article body default: 16–18 px desktop, comfortable line-height 1.65–1.8.
- Maximum reading line length: approximately 65–80 characters.
- Use semantic type scale; avoid arbitrary per-screen font sizes.

## 4. Spacing and shape

- Base spacing unit: 4 px.
- Common spacing: 4, 8, 12, 16, 24, 32, 48, 64.
- Card radius: 12–16 px.
- Input/button radius: 8–12 px.
- Pill radius only for tags/status chips where meaningful.
- Borders are subtle; avoid excessive shadows and glassmorphism.
- Content width should prioritize reading comfort.

## 5. Components

Required primitives:
- Button: primary, secondary, tertiary, destructive, icon-only.
- Input, textarea, search input, select, checkbox, radio, switch.
- Dialog, drawer, popover, tooltip, dropdown.
- Tabs, breadcrumbs, pagination, command/search palette.
- Card, Wiki card, article card, stat card.
- Badge, tag, avatar, avatar group.
- Table, data list, empty state, skeleton, alert, toast.
- Article typography, table of contents, revision diff.
- Navigation header, Wiki sidebar, mobile navigation.
- Editor toolbar and permission-aware action menus.

Components must support keyboard navigation, visible focus, disabled/loading states, error messaging, and responsive layouts.

## 6. Iconography

- Library: Lucide.
- Use outline icons for general navigation and default UI.
- Use filled variants selectively for active/selected states.
- Maintain consistent stroke weight and optical size.
- Custom SVG brand icons are reserved for KUROHA identity and distinctive product actions.
- Do not use emoji as replacement for core interface icons.

## 7. Motion

- Short, purposeful transitions only.
- Respect `prefers-reduced-motion`.
- No motion required to understand state.
- Avoid parallax and decorative animations that slow reading or mobile devices.

## 8. Wiki theming

Wiki owners may customize a constrained theme:
- logo and icon;
- accent color from accessible palette;
- optional cover image;
- navigation labels/order;
- typography preset from approved choices;
- light/dark preference;
- layout preset.

Do not permit arbitrary CSS or JavaScript in the initial platform. Theme configuration must be schema-validated and contrast-checked. KUROHA platform controls and security UI remain consistent across tenants.

## Motion, reading and interaction additions

- Easing tokens: `--ease-out` and `--ease-in-out`; durations `--duration-fast` (150ms), `--duration-base` (200ms), `--duration-slow` (300ms).
- Buttons respond with `active:scale-[0.97]`; transitions always list exact properties, never `all`.
- `EnsoMark` is the brand motif (hero, footer, empty states, CTA, error pages). The `draw` variant animates once on load via `enso-draw`.
- Cards have `interactive`, `stat` and `media` variants; use `interactive` for anything clickable.
- Reading aids: `ReadingProgress` (top hairline), `ArticleToc` (sticky, IntersectionObserver), `ReadingTools` (text scale, column width, bookmark, resume) persisted in localStorage.
- The command palette (`⌘K`) is the primary search entry on desktop and a bottom sheet on mobile.
- Theme is tri-state (light/dark/system), stored in the `kuroha-theme` cookie and resolved before paint; color changes use the 200ms `.theme-transition` unless reduced motion is requested.
- Skeletons use a shimmer (`skeleton`), not a pulse.
