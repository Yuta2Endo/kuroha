import { Search } from 'lucide-react';

import { Button } from '@kuroha/ui';

import { t, type Locale } from '@/lib/i18n';

export type SearchFormProps = {
  id?: string;
  compact?: boolean;
  defaultValue?: string;
  action?: string;
  label?: string;
  locale?: Locale;
};

export function SearchForm({
  id = 'site-search',
  compact = false,
  defaultValue,
  action = '/search',
  label,
  locale = 'en',
}: SearchFormProps) {
  const resolvedLabel = label ?? t(locale, 'nav.search');
  return (
    <form action={action} method="get" role="search" className="w-full">
      <label htmlFor={id} className="sr-only">
        {resolvedLabel}
      </label>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-subtle"
            aria-hidden="true"
          />
          <input
            id={id}
            name="q"
            type="search"
            autoComplete="off"
            defaultValue={defaultValue}
            placeholder={t(locale, 'home.searchPlaceholder')}
            className={
              compact
                ? 'h-10 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 pl-9 pr-3 text-sm text-text transition-colors placeholder:text-text-subtle hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
                : 'h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 pl-9 pr-3 text-sm text-text transition-colors placeholder:text-text-subtle hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
            }
          />
        </div>
        {!compact ? (
          <Button type="submit" size="sm">
            {locale === 'ru' ? 'Найти' : 'Search'}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
