import Link from 'next/link';

import { Badge, Card, CardDescription, CardHeader, CardTitle } from '@kuroha/ui';

import type { PortalCategory } from '@/lib/portal-data';

export function CategoryCard({ category }: { category: PortalCategory }) {
  return (
    <Card className="h-full transition-colors hover:border-border-strong">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">
            {category.wikiCount} {category.wikiCount === 1 ? 'wiki' : 'wikis'}
          </Badge>
          <span className="text-xs text-text-subtle">{category.articleCount} sample articles</span>
        </div>
        <CardTitle>
          <Link
            href={`/category/${category.slug}`}
            className="rounded-sm transition-colors hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {category.name}
          </Link>
        </CardTitle>
        <CardDescription>{category.description}</CardDescription>
      </CardHeader>
    </Card>
  );
}
