import { SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Alert, buttonVariants, Container, EmptyState, SectionHeading } from '@kuroha/ui';

import { ArticleRow } from '@/components/article-row';
import { CategoryPill } from '@/components/category-pill';
import { DemoBanner } from '@/components/demo-banner';
import { SearchForm } from '@/components/search-form';
import { WikiCard } from '@/components/wiki-card';
import { createPageMetadata } from '@/lib/metadata';
import { getPortalData, searchPortal } from '@/lib/portal-data';

type SearchPageProps = {
  searchParams: Promise<{ q?: string | string[] }>;
};

function getQuery(params: { q?: string | string[] }): string {
  const raw = Array.isArray(params.q) ? params.q[0] : params.q;
  return raw?.trim().slice(0, 200) ?? '';
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const query = getQuery(await searchParams);

  return createPageMetadata({
    title: query ? `Search: ${query}` : 'Search',
    description: query
      ? `Search results for ${query} across sample KUROHA wikis, articles, and categories.`
      : 'Search public wikis, articles, and categories across the KUROHA network.',
    path: '/search',
  });
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query = getQuery(params);
  const data = getPortalData();
  const results = searchPortal(data, query);

  return (
    <>
      <DemoBanner />
      <Container className="py-16 sm:py-20">
        <SectionHeading
          as="h1"
          eyebrow="Search"
          title={query ? `Results for “${query}”` : 'Search KUROHA'}
          description="Search public wikis, articles, and categories. Tenant visibility rules will be enforced by the data layer when search is connected."
        />

        <div className="mt-8 max-w-3xl">
          <SearchForm id="search-page-input" defaultValue={query} />
        </div>

        {!data.demo ? (
          <div className="mt-8 max-w-3xl space-y-6">
            <Alert variant="info">
              Search is not connected in this build. This route is a shell for the future
              authorization-aware search service.
            </Alert>
            <EmptyState
              icon={<SearchX className="size-8" aria-hidden="true" />}
              title="Search is not available yet"
              description="The search index and tenant-aware filtering arrive in a later approved stage."
              action={
                <Link href="/discover" className={buttonVariants({ variant: 'secondary' })}>
                  Browse the portal
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            <Alert variant="warning">
              Demo search over sample content. Results are not production data and do not prove that
              search, visibility, or tenant isolation are implemented.
            </Alert>

            {!query ? (
              <div className="space-y-10">
                <section aria-labelledby="search-suggestions">
                  <h2
                    id="search-suggestions"
                    className="font-display text-2xl font-semibold text-text"
                  >
                    Try a subject
                  </h2>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {data.categories.map((category) => (
                      <CategoryPill key={category.slug} category={category} />
                    ))}
                  </div>
                </section>

                <section aria-labelledby="search-featured-wikis">
                  <h2
                    id="search-featured-wikis"
                    className="font-display text-2xl font-semibold text-text"
                  >
                    Featured wikis
                  </h2>
                  <div className="mt-4 grid gap-5 sm:grid-cols-2">
                    {data.wikis.slice(0, 4).map((wiki) => (
                      <WikiCard key={wiki.slug} wiki={wiki} />
                    ))}
                  </div>
                </section>
              </div>
            ) : results.total > 0 ? (
              <>
                <p className="text-sm text-text-muted" aria-live="polite">
                  {results.total} sample {results.total === 1 ? 'result' : 'results'} across wikis,
                  articles, and categories.
                </p>

                {results.wikis.length > 0 ? (
                  <section aria-labelledby="search-wikis">
                    <h2 id="search-wikis" className="font-display text-2xl font-semibold text-text">
                      Wikis <span className="text-text-subtle">({results.wikis.length})</span>
                    </h2>
                    <div className="mt-4 grid gap-5 sm:grid-cols-2">
                      {results.wikis.map((wiki) => (
                        <WikiCard key={wiki.slug} wiki={wiki} />
                      ))}
                    </div>
                  </section>
                ) : null}

                {results.articles.length > 0 ? (
                  <section aria-labelledby="search-articles">
                    <h2
                      id="search-articles"
                      className="font-display text-2xl font-semibold text-text"
                    >
                      Articles <span className="text-text-subtle">({results.articles.length})</span>
                    </h2>
                    <div className="mt-4">
                      {results.articles.map((article) => (
                        <ArticleRow key={article.slug} article={article} showSummary />
                      ))}
                    </div>
                  </section>
                ) : null}

                {results.categories.length > 0 ? (
                  <section aria-labelledby="search-categories">
                    <h2
                      id="search-categories"
                      className="font-display text-2xl font-semibold text-text"
                    >
                      Categories{' '}
                      <span className="text-text-subtle">({results.categories.length})</span>
                    </h2>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {results.categories.map((category) => (
                        <CategoryPill key={category.slug} category={category} />
                      ))}
                    </div>
                  </section>
                ) : null}
              </>
            ) : (
              <EmptyState
                icon={<SearchX className="size-8" aria-hidden="true" />}
                title="No sample results"
                description={`Nothing in the sample data matches “${query}”. Try a broader term or browse the categories.`}
                action={
                  <Link href="/categories" className={buttonVariants({ variant: 'secondary' })}>
                    Browse categories
                  </Link>
                }
              />
            )}

            {query ? (
              <p>
                <Link
                  href="/search"
                  className="rounded-sm text-sm font-medium text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  Clear search
                </Link>
              </p>
            ) : null}
          </div>
        )}
      </Container>
    </>
  );
}
