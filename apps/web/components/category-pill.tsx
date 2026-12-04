import Link from 'next/link';

import type { DemoCategory } from '@/lib/demo-data';

export function CategoryPill({ category }: { category: DemoCategory }) {
  return (
    <Link
      href="/categories"
      className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-1 px-4 py-2 text-sm text-text transition-colors hover:border-border-strong hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <span>{category.name}</span>
      <span className="text-xs text-text-subtle">{category.count}</span>
      <span className="sr-only">sample entries</span>
    </Link>
  );
}
