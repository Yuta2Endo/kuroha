import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@kuroha/ui';

import type { Locale } from '@/lib/i18n';
import type { PortalWiki } from '@/lib/portal-data';
import { WikiMonogram } from './wiki-monogram';

function articleWord(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return 'статья';
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return 'статьи';
  }
  return 'статей';
}

export function WikiCard({ wiki, locale = 'en' }: { wiki: PortalWiki; locale?: Locale }) {
  const ru = locale === 'ru';

  return (
    <Card variant="interactive" className="group relative h-full overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-accent/50 to-transparent opacity-0 transition-opacity group-hover:opacity-100"
      />
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <WikiMonogram name={wiki.name} slug={wiki.slug} size="sm" />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Badge variant="accent">{wiki.categoryName}</Badge>
            <span className="text-xs text-text-subtle">{wiki.language}</span>
          </div>
        </div>
        <CardTitle>
          <Link
            href={`/wikis/${wiki.slug}`}
            style={{ viewTransitionName: `wiki-title-${wiki.slug}` }}
            className="rounded-sm transition-colors group-hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus after:absolute after:inset-0"
          >
            {wiki.name}
          </Link>
        </CardTitle>
        <CardDescription>{wiki.description}</CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-xs text-text-subtle">
          <span>
            {ru
              ? `${wiki.articleCount} ${articleWord(wiki.articleCount)}`
              : `${wiki.articleCount} sample ${wiki.articleCount === 1 ? 'article' : 'articles'}`}
          </span>
          <span className="inline-flex items-center gap-1 transition-colors group-hover:text-accent-text">
            {wiki.updatedAt}
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
