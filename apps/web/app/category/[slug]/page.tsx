import { ArrowLeft, Compass } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { buttonVariants, Container, EmptyState, SectionHeading } from '@kuroha/ui';

import { ArticleRow } from '@/components/article-row';
import { CategoryPill } from '@/components/category-pill';
import { DemoBanner } from '@/components/demo-banner';
import { WikiCard } from '@/components/wiki-card';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';
import {
  getArticlesForCategory,
  getCategoryBySlug,
  getPortalData,
  getWikisForCategory,
} from '@/lib/portal-data';

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
};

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

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = getPortalData();
  const category = getCategoryBySlug(data, slug);
  const locale = await getLocale();
  const ru = locale === 'ru';

  if (!category) {
    return createPageMetadata({
      title: ru ? 'Категория не найдена' : 'Category not found',
      description: ru
        ? 'Запрошенная категория недоступна в этом превью.'
        : 'The requested category is not available in this preview.',
      path: `/category/${slug}`,
    });
  }

  return createPageMetadata({
    title: category.name,
    description: category.description,
    path: `/category/${category.slug}`,
  });
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const locale = await getLocale();
  const ru = locale === 'ru';
  const data = getPortalData();
  const category = getCategoryBySlug(data, slug);

  if (!category) {
    notFound();
  }

  const wikis = getWikisForCategory(data, category.slug);
  const articles = getArticlesForCategory(data, category.slug);
  const otherCategories = data.categories.filter((item) => item.slug !== category.slug);

  return (
    <>
      <DemoBanner />
      <Container className="py-16 sm:py-20">
        <Link
          href="/categories"
          className="inline-flex items-center gap-2 rounded-sm text-sm text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {ru ? 'Все категории' : 'All categories'}
        </Link>

        <div className="mt-6">
          <SectionHeading
            as="h1"
            eyebrow={ru ? 'Категория' : 'Category'}
            title={category.name}
            description={category.description}
          />
          <p className="mt-3 text-sm text-text-subtle">
            {category.wikiCount} {ru ? 'вики' : category.wikiCount === 1 ? 'wiki' : 'wikis'} ·{' '}
            {category.articleCount}{' '}
            {ru
              ? articleWord(category.articleCount)
              : category.articleCount === 1
                ? 'article'
                : 'articles'}
          </p>
        </div>

        <section aria-labelledby="category-wikis" className="mt-12">
          <h2 id="category-wikis" className="font-display text-2xl font-semibold text-text">
            {ru ? `Вики в категории «${category.name}»` : `Wikis in ${category.name}`}
          </h2>
          {wikis.length > 0 ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {wikis.map((wiki) => (
                <WikiCard key={wiki.slug} wiki={wiki} locale={locale} />
              ))}
            </div>
          ) : (
            <div className="mt-6">
              <EmptyState
                icon={<Compass className="size-8" aria-hidden="true" />}
                title={
                  ru
                    ? 'В этой категории пока нет публичных вики'
                    : 'No public wikis in this category yet'
                }
                description={
                  ru
                    ? 'Попробуйте другую категорию или откройте полный каталог вики.'
                    : 'Try another category or browse the full wiki directory.'
                }
                action={
                  <Link href="/wikis" className={buttonVariants({ variant: 'secondary' })}>
                    {ru ? 'Все вики' : 'Browse all wikis'}
                  </Link>
                }
              />
            </div>
          )}
        </section>

        <section aria-labelledby="category-articles" className="mt-14">
          <h2 id="category-articles" className="font-display text-2xl font-semibold text-text">
            {ru ? 'Недавние примерные статьи' : 'Recent sample articles'}
          </h2>
          <div className="mt-4">
            {articles.length > 0 ? (
              articles.map((article) => (
                <ArticleRow key={article.slug} article={article} showSummary />
              ))
            ) : (
              <EmptyState
                title={
                  ru
                    ? 'В этой категории пока нет публичных статей'
                    : 'No public articles in this category yet'
                }
                description={
                  ru
                    ? 'Опубликованные статьи появятся здесь, когда будет подключён слой контента.'
                    : 'Published articles will appear here when the content layer is connected.'
                }
              />
            )}
          </div>
        </section>

        {otherCategories.length > 0 ? (
          <section aria-labelledby="other-categories" className="mt-14">
            <h2 id="other-categories" className="font-display text-2xl font-semibold text-text">
              {ru ? 'Другие категории' : 'Other categories'}
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {otherCategories.map((item) => (
                <CategoryPill key={item.slug} category={item} locale={locale} />
              ))}
            </div>
          </section>
        ) : null}
      </Container>
    </>
  );
}
