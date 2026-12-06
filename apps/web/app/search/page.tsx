import { SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

import type { SearchResponse } from '@kuroha/contracts';
import { Alert, buttonVariants, cn, Container, EmptyState, SectionHeading } from '@kuroha/ui';

import { RecentSearches } from '@/components/recent-searches';
import { SearchForm } from '@/components/search-form';
import { createPageMetadata } from '@/lib/metadata';
import { pluralize } from '@/lib/plural';
import { searchPublicContent, WikiApiError } from '@/lib/wiki-api';
import { getLocale } from '@/lib/locale';

type SearchType = 'all' | 'articles' | 'wikis';

const PAGE_SIZE = 20;

type SearchPageProps = {
  searchParams: Promise<{
    q?: string | string[];
    page?: string | string[];
    type?: string | string[];
  }>;
};

function getQuery(params: { q?: string | string[] }): string {
  const raw = Array.isArray(params.q) ? params.q[0] : params.q;
  return raw?.trim().slice(0, 120) ?? '';
}

function getPage(params: { page?: string | string[] }): number {
  const raw = Array.isArray(params.page) ? params.page[0] : params.page;
  const parsed = Number.parseInt(raw ?? '1', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function getType(params: { type?: string | string[] }): SearchType {
  const raw = Array.isArray(params.type) ? params.type[0] : params.type;
  return raw === 'articles' || raw === 'wikis' ? raw : 'all';
}

function searchHref(query: string, options: { page?: number; type?: SearchType } = {}): string {
  const params = new URLSearchParams({ q: query });
  if (options.type && options.type !== 'all') {
    params.set('type', options.type);
  }
  if (options.page && options.page > 1) {
    params.set('page', String(options.page));
  }
  return `/search?${params.toString()}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function Highlight({ text, query }: { text: string; query: string }): ReactNode {
  if (!query) return text;
  const needle = query.toLowerCase();
  return text.split(new RegExp(`(${escapeRegExp(query)})`, 'gi')).map((part, index) =>
    part.toLowerCase() === needle ? (
      <mark key={`${index}-${part}`} className="rounded-sm bg-accent/20 px-0.5 text-text">
        {part}
      </mark>
    ) : (
      part
    ),
  );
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
  const params = await searchParams;
  const query = getQuery(params);
  const page = getPage(params);
  const type = getType(params);
  const dateFormat = new Intl.DateTimeFormat(ru ? 'ru-RU' : 'en-US', { dateStyle: 'medium' });
  let results: SearchResponse | null = null;
  let error: string | null = null;

  if (query) {
    try {
      results = await searchPublicContent(query, PAGE_SIZE, (page - 1) * PAGE_SIZE);
    } catch (searchError) {
      error =
        searchError instanceof WikiApiError
          ? searchError.message
          : 'Search is temporarily unavailable.';
    }
  }

  const visibleCount = results
    ? type === 'wikis'
      ? results.wikis.length
      : type === 'articles'
        ? results.articles.length
        : results.total
    : 0;
  const visibleHasMore = type === 'wikis' ? false : Boolean(results?.hasMore);

  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'Поиск' : 'Search'}
        title={
          query
            ? ru
              ? `Результаты для "${query}"`
              : `Results for "${query}"`
            : ru
              ? 'Поиск по KUROHA'
              : 'Search KUROHA'
        }
        description={
          ru
            ? 'Поиск по публичным вики и опубликованным статьям. Приватный и приостановленный контент исключается API.'
            : 'Search public Wikis and published articles. Private and suspended tenant content is excluded by the API before results are returned.'
        }
      />

      <div className="mt-8 max-w-3xl">
        <SearchForm id="search-page-input" defaultValue={query} locale={locale} />
        <RecentSearches query={query} locale={locale} />
      </div>

      {error ? (
        <div className="mt-8 max-w-3xl">
          <Alert variant="danger">{error}</Alert>
        </div>
      ) : null}

      {!query ? (
        <div className="mt-8 max-w-3xl space-y-6">
          <Alert variant="info">
            {ru
              ? 'Введите тему, название статьи или вики. Поиск возвращает только публичный опубликованный контент активных вики.'
              : 'Enter a subject, article title, or Wiki name. Search only returns public, published content from active Wikis.'}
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
          <div className="space-y-4">
            <p className="text-sm text-text-muted" aria-live="polite">
              {visibleCount}
              {visibleHasMore ? '+' : ''}{' '}
              {ru
                ? pluralize(visibleCount, {
                    one: 'результат',
                    few: 'результата',
                    many: 'результатов',
                  })
                : visibleCount === 1
                  ? 'result'
                  : 'results'}{' '}
              {ru ? 'по запросу' : 'for'} &quot;{results.query}&quot;.
            </p>

            <nav
              aria-label={ru ? 'Фильтр результатов' : 'Filter results'}
              className="flex flex-wrap gap-2"
            >
              {(
                [
                  { value: 'all', label: ru ? 'Все' : 'All' },
                  { value: 'articles', label: ru ? 'Статьи' : 'Articles' },
                  { value: 'wikis', label: ru ? 'Вики' : 'Wikis' },
                ] as const
              ).map((tab) => (
                <Link
                  key={tab.value}
                  href={searchHref(query, { type: tab.value })}
                  aria-current={type === tab.value ? 'page' : undefined}
                  className={cn(
                    'rounded-full border px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                    type === tab.value
                      ? 'border-accent/40 bg-accent/10 text-text'
                      : 'border-border text-text-muted hover:border-border-strong hover:text-text',
                  )}
                >
                  {tab.label}
                </Link>
              ))}
            </nav>
          </div>

          {results.total === 0 && page === 1 ? (
            <EmptyState
              icon={<SearchX className="size-8" aria-hidden="true" />}
              title={ru ? 'Нет публичных результатов' : 'No public results'}
              description={
                ru
                  ? `Ничего публичного не найдено по запросу "${results.query}". Попробуйте другой запрос.`
                  : `Nothing public matches "${results.query}". Try a broader term or check the spelling.`
              }
              action={
                <Link href="/discover" className={buttonVariants({ variant: 'secondary' })}>
                  {ru ? 'Открыть портал' : 'Browse the portal'}
                </Link>
              }
            />
          ) : null}

          {results.total === 0 && page > 1 ? (
            <Alert variant="info">
              {ru ? 'На этой странице больше нет результатов.' : 'No more results on this page.'}{' '}
              <Link
                href={searchHref(query, { type })}
                className="rounded-sm font-medium text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {ru ? 'Вернуться к первой странице' : 'Back to the first page'}
              </Link>
            </Alert>
          ) : null}

          {(type === 'all' || type === 'wikis') && results.wikis.length > 0 ? (
            <section aria-labelledby="search-wikis">
              <h2 id="search-wikis" className="font-display text-2xl font-semibold text-text">
                {ru ? 'Вики' : 'Wikis'}{' '}
                <span className="text-text-subtle">({results.wikis.length})</span>
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {results.wikis.map((wiki) => (
                  <article
                    key={wiki.slug}
                    className="rounded-[var(--radius-card)] border border-border bg-surface-1 p-5 transition-colors hover:border-border-strong"
                  >
                    <h3 className="font-display text-lg font-semibold text-text">
                      <Link
                        href={`/w/${wiki.slug}`}
                        className="rounded-sm hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        <Highlight text={wiki.name} query={results.query} />
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-text-muted">
                      <Highlight
                        text={
                          wiki.description ||
                          (ru ? 'Публичного описания пока нет.' : 'No public description yet.')
                        }
                        query={results.query}
                      />
                    </p>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {(type === 'all' || type === 'articles') && results.articles.length > 0 ? (
            <section aria-labelledby="search-articles">
              <h2 id="search-articles" className="font-display text-2xl font-semibold text-text">
                {ru ? 'Статьи' : 'Articles'}{' '}
                <span className="text-text-subtle">({results.articles.length})</span>
              </h2>
              <div className="mt-4 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface-1">
                {results.articles.map((article) => (
                  <article key={`${article.wikiSlug}-${article.slug}`} className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                      <Highlight text={article.wikiName} query={results.query} />
                    </p>
                    <h3 className="mt-1 font-display text-xl font-semibold text-text">
                      <Link
                        href={article.canonicalPath}
                        className="rounded-sm hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        <Highlight text={article.title} query={results.query} />
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-text-muted">
                      <Highlight text={article.summary || article.snippet} query={results.query} />
                    </p>
                    <p className="mt-2 text-xs text-text-subtle">
                      {ru ? 'Обновлено' : 'Updated'}{' '}
                      <time dateTime={article.updatedAt} className="tabular-nums">
                        {dateFormat.format(new Date(article.updatedAt))}
                      </time>
                    </p>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {type !== 'wikis' && (page > 1 || visibleHasMore) ? (
            <nav
              aria-label={ru ? 'Страницы результатов' : 'Result pages'}
              className="flex items-center justify-between gap-3 border-t border-border pt-6"
            >
              {page > 1 ? (
                <Link
                  href={searchHref(query, { page: page - 1, type })}
                  className={buttonVariants({ variant: 'secondary' })}
                >
                  {ru ? 'Назад' : 'Previous'}
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm tabular-nums text-text-subtle">
                {ru ? `Страница ${page}` : `Page ${page}`}
              </span>
              {visibleHasMore ? (
                <Link
                  href={searchHref(query, { page: page + 1, type })}
                  className={buttonVariants({ variant: 'secondary' })}
                >
                  {ru ? 'Дальше' : 'Next'}
                </Link>
              ) : (
                <span />
              )}
            </nav>
          ) : null}

          <p>
            <Link
              href="/search"
              className="rounded-sm text-sm font-medium text-accent-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {ru ? 'Сбросить поиск' : 'Clear search'}
            </Link>
          </p>
        </div>
      ) : null}
    </Container>
  );
}
