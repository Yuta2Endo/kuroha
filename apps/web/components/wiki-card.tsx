import Link from 'next/link';

import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@kuroha/ui';

import type { PortalWiki } from '@/lib/portal-data';

export function WikiCard({ wiki }: { wiki: PortalWiki }) {
  return (
    <Card className="h-full transition-colors hover:border-border-strong">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">{wiki.categoryName}</Badge>
          <span className="text-xs text-text-subtle">{wiki.language}</span>
        </div>
        <CardTitle>
          <Link
            href={`/wikis/${wiki.slug}`}
            className="rounded-sm transition-colors hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {wiki.name}
          </Link>
        </CardTitle>
        <CardDescription>{wiki.description}</CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        <p className="text-xs text-text-subtle">
          {wiki.articleCount} sample {wiki.articleCount === 1 ? 'article' : 'articles'} · Updated{' '}
          {wiki.updatedAt}
        </p>
      </CardContent>
    </Card>
  );
}
