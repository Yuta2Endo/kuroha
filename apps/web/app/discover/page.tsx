import { Compass, Library, TrendingUp } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Alert, buttonVariants, Container, EmptyState, SectionHeading } from '@kuroha/ui';

import { ArticleRow } from '@/components/article-row';
import { CategoryPill } from '@/components/category-pill';
import { DemoBanner } from '@/components/demo-banner';
import { Pagination } from '@/components/pagination';
import { WikiCard } from '@/components/wiki-card';
import { createPageMetadata } from '@/lib/metadata';
import {
  getFeaturedWikis,
  getPortalData,
  getTrendingArticles,
  paginate,
  parsePage,
} from '@/lib/portal-data';
import { getLocale } from '@/lib/locale';

export const metadata: Metadata = createPageMetadata({
  title: 'Discover',
  description:
    'Browse public wikis, categories, and recently updated articles from the KUROHA network.',
  path: '/discover',
});

type DiscoverPageProps = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function DiscoverPage({ searchParams }: DiscoverPageProps) {
  const locale = await getLocale();
  const ru = locale === 'ru';
  const params = await searchParams;
  const data = getPortalData();
  const page = paginate(data.articles, parsePage(params.page), 6);
  const trending = getTrendingArticles(data, 3);
  const featured = getFeaturedWikis(data, 2);

  return (
    <>
      <DemoBanner />
      <Container className="py-16 sm:py-20">
        <SectionHeading
          as="h1"
          eyebrow={ru ? 'Обзор' : 'Discover'}
          title={ru ? 'Найдите следующую тему для погружения' : 'Find your next rabbit hole'}
          description={
            ru
              ? 'Удобный просмотр публичных обновлений независимых вики. В этом превью показан пример контента.'
              : 'A reader-friendly view of public updates across independent wikis. Sample content is shown in this preview.'
          }
        />

        {!data.demo ? (
          <div className="mt-8 max-w-3xl space-y-6">
            <Alert variant="info">
              {ru
                ? 'Обнаружение не подключено в этой сборке. Публичные ленты появятся после реализации аренды, видимости и контента.'
                : 'Discovery is not connected in this build. Public feeds will appear after tenancy, visibility, and content are implemented.'}
            </Alert>
            <EmptyState
              icon={<Compass className="size-8" aria-hidden="true" />}
              title={ru ? 'Публичной ленты пока нет' : 'No public feed yet'}
              description={
                ru
                  ? 'Макет, пагинация и пустые состояния готовы к подключению публичного слоя данных.'
                  : 'The layout, pagination, and empty states are ready for the public data layer.'
              }
              action={
                <Link href="/" className={buttonVariants({ variant: 'secondary' })}>
                  {ru ? 'Вернуться на портал' : 'Back to the portal'}
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)] lg:gap-16">
            <section aria-labelledby="latest-updates">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 id="latest-updates" className="font-display text-2xl font-semibold text-text">
                    {ru ? 'Последние публичные обновления' : 'Latest public updates'}
                  </h2>
                  <p className="mt-1 text-sm text-text-muted">
                    {ru
                      ? 'Упорядочено по времени обновления в примерах, без персонального ранжирования.'
                      : 'Ordered by sample update time, not personalized ranking.'}
                  </p>
                </div>
                <Link href="/search" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                  {ru ? 'Поиск' : 'Search'}
                </Link>
              </div>

              <div className="mt-6">
                {page.items.length > 0 ? (
                  page.items.map((article) => (
                    <ArticleRow key={article.slug} article={article} showSummary />
                  ))
                ) : (
                  <EmptyState
                    icon={<Library className="size-8" aria-hidden="true" />}
                    title={ru ? 'На этой странице нет обновлений' : 'No updates on this page'}
                    description={
                      ru
                        ? 'Попробуйте первую страницу или вернитесь на портал.'
                        : 'Try the first page or return to the portal.'
                    }
                    action={
                      <Link href="/discover" className={buttonVariants({ variant: 'secondary' })}>
                        {ru ? 'Первая страница' : 'First page'}
                      </Link>
                    }
                  />
                )}
              </div>

              <Pagination
                basePath="/discover"
                page={page.page}
                totalPages={page.totalPages}
                totalItems={page.totalItems}
                pageSize={page.pageSize}
                itemLabel={ru ? 'примерных статей' : 'sample articles'}
                locale={locale}
              />
            </section>

            <aside
              className="space-y-10"
              aria-label={ru ? 'Подборки и категории' : 'Discovery highlights'}
            >
              <section aria-labelledby="discover-trending">
                <h2
                  id="discover-trending"
                  className="flex items-center gap-2 font-display text-xl font-semibold text-text"
                >
                  <TrendingUp className="size-5 text-accent-text" aria-hidden="true" />
                  {ru ? 'Сейчас в тренде' : 'Trending now'}
                </h2>
                <div className="mt-4">
                  {trending.length > 0 ? (
                    trending.map((article) => <ArticleRow key={article.slug} article={article} />)
                  ) : (
                    <p className="text-sm text-text-muted">
                      {ru ? 'Популярных статей пока нет.' : 'No trending articles yet.'}
                    </p>
                  )}
                </div>
              </section>

              <section aria-labelledby="discover-wikis">
                <h2 id="discover-wikis" className="font-display text-xl font-semibold text-text">
                  {ru ? 'Избранные вики' : 'Featured wikis'}
                </h2>
                <div className="mt-4 grid gap-4">
                  {featured.map((wiki) => (
                    <WikiCard key={wiki.slug} wiki={wiki} locale={locale} />
                  ))}
                </div>
              </section>

              <section aria-labelledby="discover-categories">
                <h2
                  id="discover-categories"
                  className="font-display text-xl font-semibold text-text"
                >
                  {ru ? 'Категории' : 'Browse categories'}
                </h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  {data.categories.map((category) => (
                    <CategoryPill key={category.slug} category={category} locale={locale} />
                  ))}
                </div>
              </section>
            </aside>
          </div>
        )}
      </Container>
    </>
  );
}
