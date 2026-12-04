# 02 — Information Architecture

## 1. Host and URL model

- `kuroha.org` — central portal.
- `{wiki-slug}.kuroha.org` — Wiki home and content.
- Custom domains — optional, verified, and mapped to a Wiki.
- Platform account routes may live on `kuroha.org`; authenticated Wiki actions resolve tenant context from the validated host/domain mapping.

Canonical URL generation must be centralized. Never trust a client-supplied tenant ID as proof of tenant context.

## 2. Portal sitemap

- `/` — Portal homepage
- `/discover` — discovery feed
- `/wikis` — Wiki directory
- `/categories` — categories
- `/category/{slug}` — category page
- `/search?q=...` — global search
- `/community` — public community overview
- `/create` — create Wiki
- `/about` — about
- `/help` — help center
- `/legal/privacy`
- `/legal/terms`
- `/login`, `/register`, `/forgot-password`
- `/account/*` — account settings and profile
- `/dashboard` — user's Wiki overview

## 3. Wiki sitemap

- `/` — Wiki home
- `/wiki/{article-slug}` — article
- `/category/{slug}` — category
- `/tag/{slug}` — tag
- `/special/recent-changes`
- `/special/all-pages`
- `/special/random`
- `/search?q=...` — scoped search
- `/create-page`
- `/edit/{article-slug}`
- `/history/{article-slug}`
- `/diff/{article-id}/{revision-a}/{revision-b}`
- `/talk/{article-slug}`
- `/members`
- `/contributions/{username}`
- `/settings/*` — authorized administrators
- `/admin/*` — moderation and management

Route names may be adjusted after repository and SEO review. Avoid collisions between reserved system routes and user-defined article slugs.

## 4. Portal homepage layout

1. Header: logo, Discover, Wikis, Community, search, theme, account.
2. Hero: “Knowledge Without Boundaries”, global search, concise explanation, Explore/Create actions.
3. Featured Wikis.
4. Explore categories.
5. Trending public articles.
6. Recently updated public articles.
7. Community highlights.
8. Create your Wiki CTA.
9. Footer: product, documentation, support, legal.

Every dynamic section must have loading, empty, error, and populated states. Featured and trending placements must be based on transparent ranking rules and abuse-resistant signals.

## 5. Wiki page layout

- Wiki identity bar: logo, name, description, owner-defined accent/theme.
- Wiki navigation.
- Scoped search.
- Main content area.
- Optional sidebar: categories, related pages, table of contents.
- Article actions: edit, history, discuss, watch/report based on permissions.
- Footer with license/attribution and Wiki-specific policy links.

## 6. Navigation rules

- Platform navigation and Wiki navigation are distinct.
- A user must always know which Wiki they are editing.
- Show a clear tenant identity in editor, admin, and moderation screens.
- On mobile, use compact navigation and a menu/sheet; do not force every destination into a bottom bar.
- Preserve browser back/forward behavior and deep links.
