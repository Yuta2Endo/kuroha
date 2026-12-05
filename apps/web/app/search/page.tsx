import { SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import type { SearchResponse } from '@kuroha/contracts';
import { Alert, buttonVariants, Container, EmptyState, SectionHeading } from '@kuroha/ui';

import { SearchForm } from '@/components/search-form';
import { createPageMetadata } from '@/lib/metadata';
import { searchPublicContent, WikiApiError } from '@/lib/wiki-api';
import { getLocale } from '@/lib/locale';

type SearchPageProps = {
  searchParams: Promise<{ q?: string | string[] }>;
};

function getQuery(params: { q?: string | string[] }): string {
  const raw = Array.isArray(params.q) ? params.q[0] : params.q;
  return raw?.trim().slice(0, 120) ?? '';
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const query = getQuery(await searchParams);
  return createPageMetadata({
    title: query ? `Search: ${query}` : 'Search',
    description: query
      ? `Public KUROHA results for ${query}.`
      : 'Search public wikis and published articles across the KUROHA network.',
    path: '/search',
  });
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const locale = await getLocale();
  const ru = locale === 'ru';
  const query = getQuery(await searchParams);
  let results: SearchResponse | null = null;
  let error: string | null = null;

  if (query) {
    try {
      results = await searchPublicContent(query, 20);
    } catch (searchError) {
      error =
        searchError instanceof WikiApiError
          ? searchError.message
          : 'Search is temporarily unavailable.';
    }
  }

  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'Поиск' : 'Search'}
        title={query ? (ru ? `Результаты для "${query}"` : `Results for "${query}"`) : (ru ? 'Поиск по KUROHA' : 'Search KUROHA')}
        description={ru ? 'Поиск по публичным вики и опубликованным статьям. Приватный и приостановленный контент исключается API.' : 'Search public Wikis and published articles. Private and suspended tenant content is excluded by the API before results are returned.'}
      />

      <div className="mt-8 max-w-3xl">
        <SearchForm id="search-page-input" defaultValue={query} locale={locale} />
      </div>

      {error ? (
        <div className="mt-8 max-w-3xl">
          <Alert variant="danger">{error}</Alert>
        </div>
      ) : null}

      {!query ? (
        <div className="mt-8 max-w-3xl space-y-6">
          <Alert variant="info">
            {ru ? 'Введите тему, название статьи или вики. Поиск возвращает только публичный опубликованный контент активных вики.' : 'Enter a subject, article title, or Wiki name. Search only returns public, published content from active Wikis.'}
          </Alert>
          <div className="flex flex-wrap gap-3">
            <Link href="/discover" className={buttonVariants({ variant: 'secondary' })}>
              {ru ? 'Смотреть обновления' : 'Browse recent updates'}
            </Link>
            <Link href="/wikis" className={buttonVariants({ variant: 'secondary' })}>
              {ru ? 'Смотреть вики' : 'Browse Wikis'}
            </Link>
          </div>
        </div>
      ) : null}

      {query && results ? (
        <div className="mt-8 space-y-10">
          <p className="text-sm text-text-muted" aria-live="polite">
            {results.total} {results.total === 1 ? (ru ? 'результат' : 'result') : (ru ? 'результатов' : 'results')} {ru ? 'по запросу' : 'for'} &quot;{results.query}&quot;.
          </p>

          {results.total === 0 ? (
            <EmptyState
              icon={<SearchX className="size-8" aria-hidden="true" />}
              title={ru ? 'Нет публичных результатов' : 'No public results'}
              description={ru ? `Ничего публичного не найдено по запросу "${results.query}". Попробуйте другой запрос.` : `Nothing public matches "${results.query}". Try a broader term or check the spelling.`}
              action={
                <Link href="/discover" className={buttonVariants({ variant: 'secondary' })}>
                  {ru ? 'Открыть портал' : 'Browse the portal'}
                </Link>
              }
            />
          ) : null}

          {results.wikis.length > 0 ? (
            <section aria-labelledby="search-wikis">
              <h2 id="search-wikis" className="font-display text-2xl font-semibold text-text">
                {ru ? 'Вики' : 'Wikis'} <span className="text-text-subtle">({results.wikis.length})</span>
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {results.wikis.map((wiki) => (
                  <article
                    key={wiki.slug}
                    className="rounded-[var(--radius-card)] border border-border bg-surface-1 p-5"
                  >
                    <h3 className="font-display text-lg font-semibold text-text">
                      <Link
                        href={`/w/${wiki.slug}`}
                        className="rounded-sm hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        {wiki.name}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-text-muted">
                      {wiki.description || 'No public description yet.'}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {results.articles.length > 0 ? (
            <section aria-labelledby="search-articles">
              <h2 id="search-articles" className="font-display text-2xl font-semibold text-text">
                Articles <span className="text-text-subtle">({results.articles.length})</span>
              </h2>
              <div className="mt-4 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface-1">
                {results.articles.map((article) => (
                  <article key={`${article.wikiSlug}-${article.slug}`} className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                      {article.wikiName}
                    </p>
                    <h3 className="mt-1 font-display text-xl font-semibold text-text">
                      <Link
                        href={article.canonicalPath}
                        className="rounded-sm hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        {article.title}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-text-muted">
                      {article.summary || article.snippet}
                    </p>
                    <p className="mt-2 text-xs text-text-subtle">
                      Updated {new Date(article.updatedAt).toLocaleDateString('en')}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          <p>
            <Link
              href="/search"
              className="rounded-sm text-sm font-medium text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Clear search
            </Link>
          </p>
        </div>
      ) : null}
    </Container>
  );
}
