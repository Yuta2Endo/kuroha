import { BarChart3, Compass } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { buttonVariants, Container, EmptyState, SectionHeading } from '@kuroha/ui';

import { DemoBanner } from '@/components/demo-banner';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';
import { pluralize } from '@/lib/plural';
import { getPortalData } from '@/lib/portal-data';

export const metadata: Metadata = createPageMetadata({
  title: 'Statistics',
  description:
    'Aggregate numbers for the KUROHA network: wikis, articles, categories and languages.',
  path: '/statistics',
});

export default async function StatisticsPage() {
  const locale = await getLocale();
  const ru = locale === 'ru';
  const data = getPortalData();

  if (data.wikis.length === 0) {
    return (
      <>
        <DemoBanner />
        <Container className="py-16 sm:py-20">
          <SectionHeading
            as="h1"
            eyebrow={ru ? 'Платформа' : 'Platform'}
            title={ru ? 'Статистика' : 'Statistics'}
          />
          <div className="mt-8">
            <EmptyState
              icon={<BarChart3 className="size-8" aria-hidden="true" />}
              title={ru ? 'Пока нет данных' : 'No numbers yet'}
              description={
                ru
                  ? 'Статистика появится, когда будет подключён публичный контент.'
                  : 'Statistics will appear when public content is connected.'
              }
              action={
                <Link href="/" className={buttonVariants({ variant: 'secondary' })}>
                  {ru ? 'На главную портала' : 'Back to the portal'}
                </Link>
              }
            />
          </div>
        </Container>
      </>
    );
  }

  const languages = new Map<string, number>();
  for (const wiki of data.wikis) {
    languages.set(wiki.language, (languages.get(wiki.language) ?? 0) + 1);
  }
  const sortedLanguages = [...languages.entries()].sort((a, b) => b[1] - a[1]);
  const topWikis = [...data.wikis].sort((a, b) => b.articleCount - a.articleCount).slice(0, 6);
  const maxCategoryArticles = Math.max(
    1,
    ...data.categories.map((category) => category.articleCount),
  );
  const maxLanguageWikis = Math.max(1, ...sortedLanguages.map(([, count]) => count));

  const totals = [
    {
      label: ru ? 'Вики' : 'Wikis',
      value: data.wikis.length,
      detail: ru ? 'независимых сообществ' : 'independent communities',
    },
    {
      label: ru ? 'Статьи' : 'Articles',
      value: data.articles.length,
      detail: ru ? 'опубликовано' : 'published',
    },
    {
      label: ru ? 'Категории' : 'Categories',
      value: data.categories.length,
      detail: ru ? 'тематических разделов' : 'subject areas',
    },
    {
      label: ru ? 'Языки' : 'Languages',
      value: sortedLanguages.length,
      detail: ru ? 'в сети' : 'across the network',
    },
  ];

  return (
    <>
      <DemoBanner />
      <Container className="py-16 sm:py-20">
        <SectionHeading
          as="h1"
          eyebrow={ru ? 'Платформа' : 'Platform'}
          title={ru ? 'Статистика сети' : 'Network statistics'}
          description={
            ru
              ? 'Сводные числа по публичной части KUROHA: сколько вики, статей и категорий открыто читателям.'
              : 'Aggregate numbers for the public side of KUROHA: how many wikis, articles and categories are open to readers.'
          }
        />

        <dl className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {totals.map((total) => (
            <div
              key={total.label}
              className="rounded-[var(--radius-card)] border border-border bg-surface-1 p-5"
            >
              <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-text-subtle">
                {total.label}
              </dt>
              <dd className="mt-2 font-display text-4xl font-semibold tabular-nums text-text">
                {total.value}
              </dd>
              <dd className="mt-1 text-sm text-text-muted">{total.detail}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          <section aria-labelledby="statistics-categories">
            <h2 id="statistics-categories" className="font-display text-xl font-semibold text-text">
              {ru ? 'По категориям' : 'By category'}
            </h2>
            <div className="mt-4 overflow-hidden rounded-[var(--radius-card)] border border-border">
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">
                  {ru
                    ? 'Количество вики и статей в каждой категории'
                    : 'Number of wikis and articles in each category'}
                </caption>
                <thead className="bg-surface-2 text-left text-xs uppercase tracking-[0.12em] text-text-subtle">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      {ru ? 'Категория' : 'Category'}
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">
                      {ru ? 'Вики' : 'Wikis'}
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">
                      {ru ? 'Статьи' : 'Articles'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface-1">
                  {data.categories.map((category) => (
                    <tr key={category.slug}>
                      <th scope="row" className="px-4 py-3 text-left font-medium text-text">
                        {category.name}
                      </th>
                      <td className="px-4 py-3 text-right tabular-nums text-text-muted">
                        {category.wikiCount}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-3">
                          <div
                            aria-hidden="true"
                            className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-surface-2 sm:block"
                          >
                            <div
                              className="h-full rounded-full bg-accent"
                              style={{
                                width: `${Math.round((category.articleCount / maxCategoryArticles) * 100)}%`,
                              }}
                            />
                          </div>
                          <span className="w-8 text-right tabular-nums text-text-muted">
                            {category.articleCount}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="space-y-10">
            <section aria-labelledby="statistics-languages">
              <h2
                id="statistics-languages"
                className="font-display text-xl font-semibold text-text"
              >
                {ru ? 'Языки' : 'Languages'}
              </h2>
              <ul className="mt-4 space-y-3">
                {sortedLanguages.map(([language, count]) => (
                  <li key={language}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-text">{language}</span>
                      <span className="tabular-nums text-text-subtle">
                        {count}{' '}
                        {ru
                          ? pluralize(count, { one: 'вики', few: 'вики', many: 'вики' })
                          : count === 1
                            ? 'wiki'
                            : 'wikis'}
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2"
                    >
                      <div
                        className="h-full rounded-full bg-accent/70"
                        style={{ width: `${Math.round((count / maxLanguageWikis) * 100)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="statistics-top-wikis">
              <h2
                id="statistics-top-wikis"
                className="font-display text-xl font-semibold text-text"
              >
                {ru ? 'Самые активные' : 'Most active wikis'}
              </h2>
              <ol className="mt-4 space-y-3">
                {topWikis.map((wiki, index) => (
                  <li key={wiki.slug} className="flex items-baseline gap-3 text-sm">
                    <span className="w-5 shrink-0 tabular-nums text-text-subtle">{index + 1}.</span>
                    <Link
                      href={`/wikis/${wiki.slug}`}
                      className="min-w-0 flex-1 truncate rounded-sm text-text underline-offset-4 transition-colors hover:text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {wiki.name}
                    </Link>
                    <span className="shrink-0 tabular-nums text-text-subtle">
                      {wiki.articleCount}{' '}
                      {ru
                        ? pluralize(wiki.articleCount, {
                            one: 'статья',
                            few: 'статьи',
                            many: 'статей',
                          })
                        : wiki.articleCount === 1
                          ? 'article'
                          : 'articles'}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>

        <p className="mt-12 flex items-center gap-2 text-xs text-text-subtle">
          <Compass className="size-3.5" aria-hidden="true" />
          {ru
            ? 'Числа обновляются при каждой публикации в публичной части сети.'
            : 'Numbers refresh with every publication on the public side of the network.'}
        </p>
      </Container>
    </>
  );
}
