import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@kuroha/ui';

import type { Locale } from '@/lib/i18n';
import type { PortalWiki } from '@/lib/portal-data';
import { WikiMonogram } from './wiki-monogram';

export function WikiSpotlight({
  wiki,
  locale = 'en',
  className,
}: {
  wiki: PortalWiki;
  locale?: Locale;
  className?: string;
}) {
  const ru = locale === 'ru';

  return (
    <Card variant="interactive" className={`group relative overflow-hidden ${className ?? ''}`}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-accent/50 to-transparent opacity-0 transition-opacity group-hover:opacity-100"
      />
      <CardHeader className="gap-4">
        <div className="flex items-start justify-between gap-4">
          <WikiMonogram name={wiki.name} slug={wiki.slug} size="lg" />
          <Badge variant="accent">{wiki.categoryName}</Badge>
        </div>
        <CardTitle className="font-display text-2xl leading-tight tracking-tight sm:text-3xl">
          <Link
            href={`/wikis/${wiki.slug}`}
            className="rounded-sm transition-colors group-hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus after:absolute after:inset-0"
          >
            {wiki.name}
          </Link>
        </CardTitle>
        <CardDescription className="max-w-prose text-base">{wiki.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6 text-xs text-text-subtle">
        <span>
          {wiki.articleCount} sample {wiki.articleCount === 1 ? 'article' : 'articles'} ·{' '}
          {wiki.language} · {wiki.updatedAt}
        </span>
        <span className="inline-flex items-center gap-1 transition-colors group-hover:text-accent-text">
          {ru ? 'Открыть вики' : 'Read the wiki'}
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </span>
      </CardContent>
    </Card>
  );
}
