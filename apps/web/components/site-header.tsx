import Link from 'next/link';

import { brand } from '@kuroha/config';

import { t, type Locale } from '@/lib/i18n';
import { getPortalData } from '@/lib/portal-data';
import { AccountNav } from './account-nav';
import { CommandPalette, type CommandItem } from './command-palette';
import { LocaleToggle } from './locale-toggle';
import { MobileMenu } from './mobile-menu';
import { NavLink } from './nav-link';
import { ThemeToggle, type Theme } from './theme-toggle';

export type SiteHeaderProps = {
  initialTheme?: Theme;
  locale?: Locale;
};

export function SiteHeader({ initialTheme = 'dark', locale = 'en' }: SiteHeaderProps) {
  const nav = [
    { href: '/discover', label: t(locale, 'nav.discover') },
    { href: '/wikis', label: t(locale, 'nav.wikis') },
    { href: '/community', label: t(locale, 'nav.community') },
  ];
  const data = getPortalData();
  const paletteItems: CommandItem[] = [
    { id: 'page-discover', label: t(locale, 'nav.discover'), href: '/discover', group: 'Pages' },
    { id: 'page-wikis', label: t(locale, 'nav.wikis'), href: '/wikis', group: 'Pages' },
    { id: 'page-community', label: t(locale, 'nav.community'), href: '/community', group: 'Pages' },
    { id: 'page-create', label: t(locale, 'nav.createWiki'), href: '/create', group: 'Pages' },
    { id: 'page-about', label: t(locale, 'nav.about'), href: '/about', group: 'Pages' },
    ...data.wikis.map((wiki) => ({
      id: `wiki-${wiki.slug}`,
      label: wiki.name,
      meta: wiki.categoryName,
      href: `/wikis/${wiki.slug}`,
      group: 'Wikis',
    })),
    ...data.categories.map((category) => ({
      id: `category-${category.slug}`,
      label: category.name,
      meta: `${category.wikiCount} wikis`,
      href: `/category/${category.slug}`,
      group: 'Categories',
    })),
    ...data.articles.map((article) => ({
      id: `article-${article.slug}`,
      label: article.title,
      meta: article.wikiName,
      href: `/wikis/${article.wikiSlug}#${article.slug}`,
      group: 'Articles',
    })),
  ];
  return (
    <header className="site-header sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur">
      <div className="relative mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="shrink-0 rounded-sm font-display text-lg font-semibold tracking-[0.22em] text-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
        >
          {brand.name}
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {nav.map((item) => (
            <NavLink key={item.href} href={item.href} label={item.label} />
          ))}
        </nav>

        <div className="ml-auto hidden w-64 lg:block">
          <CommandPalette items={paletteItems} locale={locale} />
        </div>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <AccountNav locale={locale} />
          <LocaleToggle locale={locale} />
          <ThemeToggle initialTheme={initialTheme} locale={locale} />
          <MobileMenu locale={locale} />
        </div>
      </div>
    </header>
  );
}
