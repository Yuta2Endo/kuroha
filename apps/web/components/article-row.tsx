import Link from 'next/link';

import type { PortalArticle } from '@/lib/portal-data';

export function ArticleRow({
  article,
  showSummary = false,
}: {
  article: PortalArticle;
  showSummary?: boolean;
}) {
  return (
    <article className="group flex flex-col gap-2 border-b border-border py-4 last:border-b-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
      <div className="min-w-0 space-y-1">
        <p className="text-xs text-text-subtle">
          {article.wikiName} · {article.categoryName}
        </p>
        <h3 className="text-base font-medium leading-snug text-text">
          <Link
            href={`/wikis/${article.wikiSlug}#${article.slug}`}
            className="rounded-sm transition-colors group-hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {article.title}
          </Link>
        </h3>
        {showSummary ? <p className="text-sm text-text-muted">{article.summary}</p> : null}
      </div>
      <p className="shrink-0 text-xs tabular-nums text-text-subtle">{article.updatedAt}</p>
    </article>
  );
}
