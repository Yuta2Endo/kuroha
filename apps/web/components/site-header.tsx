import Link from 'next/link';

import { brand, primaryNav } from '@kuroha/config';

import { MobileMenu } from './mobile-menu';
import { SearchForm } from './search-form';
import { ThemeToggle, type Theme } from './theme-toggle';

export type SiteHeaderProps = {
  initialTheme?: Theme;
};

export function SiteHeader({ initialTheme = 'dark' }: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur">
      <div className="relative mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="shrink-0 rounded-sm font-display text-lg font-semibold tracking-[0.22em] text-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
        >
          {brand.name}
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {primaryNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium text-text-muted transition-colors hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto hidden w-64 lg:block">
          <SearchForm compact />
        </div>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link
            href="/login"
            className="hidden rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium text-text-muted transition-colors hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:inline-flex"
          >
            Sign in
          </Link>
          <ThemeToggle initialTheme={initialTheme} />
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
