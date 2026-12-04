import { Search } from 'lucide-react';

import { Button } from '@kuroha/ui';

export type SearchFormProps = {
  id?: string;
  compact?: boolean;
  defaultValue?: string;
  action?: string;
  label?: string;
};

export function SearchForm({
  id = 'site-search',
  compact = false,
  defaultValue,
  action = '/search',
  label = 'Search KUROHA',
}: SearchFormProps) {
  return (
    <form action={action} method="get" role="search" className="w-full">
      <label htmlFor={id} className="sr-only">
        {label}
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
            placeholder="Search wikis and articles"
            className="h-10 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 pl-9 pr-3 text-sm text-text placeholder:text-text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          />
        </div>
        {!compact ? (
          <Button type="submit" size="sm">
            Search
          </Button>
        ) : null}
      </div>
    </form>
  );
}
