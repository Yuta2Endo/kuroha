import { SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import type { SearchResponse } from '@kuroha/contracts';
import { Alert, buttonVariants, Container, EmptyState } from '@kuroha/ui';

import { SearchForm } from '@/components/search-form';
import { WikiThemeShell } from '@/components/wiki/wiki-theme-shell';
import { createPageMetadata } from '@/lib/metadata';
import { getPublicWiki, searchPublicWiki, WikiApiError } from '@/lib/wiki-api';

type WikiSearchPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
};

function getQuery(params: { q?: string | string[] }): string {
  const raw = Array.isArray(params.q) ? params.q[0] : params.q;
  return raw?.trim().slice(0, 120) ?? '';
}

export async function generateMetadata({ params }: WikiSearchPageProps): Promise<Metadata> {
  const { slug } = await params;
  return createPageMetadata({
    title: `Search ${slug}`,
    description: `Search published articles in the ${slug} Wiki.`,
    path: `/w/${slug}/search`,
  });
}

export default async function WikiSearchPage({ params, searchParams }: WikiSearchPageProps) {
  const { slug } = await params;
  const query = getQuery(await searchParams);
  const wiki = await getPublicWiki(slug);
  if (!wiki) {
    notFound();
  }

  let results: SearchResponse | null = null;
  let error: string | null = null;
  if (query) {
    try {
      results = await searchPublicWiki(slug, query, 20);
    } catch (searchError) {
      error =
        searchError instanceof WikiApiError
          ? searchError.message
          : 'Search is temporarily unavailable.';
    }
  }

  return (
    <WikiThemeShell theme={wiki.theme}>
      <Container className="py-12 sm:py-16">
        <p className="text-sm text-text-muted">
          <Link
            href={`/w/${slug}`}
            className="rounded-sm underline-offset-4 hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {wiki.name}
          </Link>{' '}
          / Search
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-text">
          Search this Wiki
        </h1>
        <div className="mt-6 max-w-2xl">
          <SearchForm
            id="wiki-search-input"
            action={`/w/${slug}/search`}
            label={`Search ${wiki.name}`}
            defaultValue={query}
          />
        </div>

        {error ? (
          <div className="mt-8 max-w-2xl">
            <Alert variant="danger">{error}</Alert>
          </div>
        ) : null}

        {query && results ? (
          <div className="mt-10 max-w-3xl space-y-6">
            <p className="text-sm text-text-muted" aria-live="polite">
              {results.total} {results.total === 1 ? 'result' : 'results'} in this Wiki.
            </p>
            {results.total === 0 ? (
              <EmptyState
                icon={<SearchX className="size-8" aria-hidden="true" />}
                title="No published articles match"
                description={`Nothing published in ${wiki.name} matches "${results.query}".`}
                action={
                  <Link href={`/w/${slug}`} className={buttonVariants({ variant: 'secondary' })}>
                    Back to the Wiki
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface-1">
                {results.articles.map((article) => (
                  <article key={article.slug} className="p-5">
                    <h2 className="font-display text-xl font-semibold text-text">
                      <Link
                        href={article.canonicalPath}
                        className="rounded-sm hover:text-[var(--wiki-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        {article.title}
                      </Link>
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-text-muted">
                      {article.summary || article.snippet}
                    </p>
                    <p className="mt-2 text-xs text-text-subtle">
                      Updated {new Date(article.updatedAt).toLocaleDateString('en')}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </Container>
    </WikiThemeShell>
  );
}
