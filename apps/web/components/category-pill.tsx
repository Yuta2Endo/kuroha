import Link from 'next/link';

import type { Locale } from '@/lib/i18n';
import type { PortalCategory } from '@/lib/portal-data';

export function CategoryPill({
  category,
  locale = 'en',
}: {
  category: PortalCategory;
  locale?: Locale;
}) {
  return (
    <Link
      href={`/category/${category.slug}`}
      className="group inline-flex items-center gap-2 rounded-full border border-border bg-surface-1 py-1.5 pl-4 pr-1.5 text-sm text-text transition-colors hover:border-border-strong hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <span>{category.name}</span>
      <span className="rounded-full bg-surface-3 px-2 py-0.5 text-xs tabular-nums text-text-muted transition-colors group-hover:text-text">
        {category.articleCount}
      </span>
      <span className="sr-only">{locale === 'ru' ? 'примерных записей' : 'sample entries'}</span>
    </Link>
  );
}
