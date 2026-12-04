import Link from 'next/link';

import type { DemoArticle } from '@/lib/demo-data';

export function ArticleRow({ article }: { article: DemoArticle }) {
  return (
    <article className="flex flex-col gap-2 border-b border-border py-4 last:border-b-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
      <div className="min-w-0 space-y-1">
        <p className="text-xs text-text-subtle">
          {article.wiki} · {article.category}
        </p>
        <h3 className="text-base font-medium leading-snug text-text">
          <Link
            href={`/search?q=${encodeURIComponent(article.title)}`}
            className="rounded-sm transition-colors hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {article.title}
          </Link>
        </h3>
      </div>
      <p className="shrink-0 text-xs text-text-subtle">{article.updatedAt}</p>
    </article>
  );
}
