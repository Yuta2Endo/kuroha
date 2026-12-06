import { Library } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { buttonVariants, Container, EmptyState, SectionHeading } from '@kuroha/ui';

import { DemoBanner } from '@/components/demo-banner';
import { WikiCard } from '@/components/wiki-card';
import { createPageMetadata } from '@/lib/metadata';
import { getPortalData, getWikisForCategory } from '@/lib/portal-data';
import { getLocale } from '@/lib/locale';

export const metadata: Metadata = createPageMetadata({
  title: 'Wikis',
  description: 'Explore independent, community-maintained knowledge spaces in the KUROHA network.',
  path: '/wikis',
});

type WikisPageProps = {
  searchParams: Promise<{ category?: string | string[] }>;
};

export default async function WikisPage({ searchParams }: WikisPageProps) {
  const locale = await getLocale();
  const ru = locale === 'ru';
  const params = await searchParams;
  const rawCategory = Array.isArray(params.category) ? params.category[0] : params.category;
  const data = getPortalData();
  const activeCategory = rawCategory
    ? data.categories.find((category) => category.slug === rawCategory)
    : undefined;
  const wikis = activeCategory ? getWikisForCategory(data, activeCategory.slug) : data.wikis;

  return (
    <>
      <DemoBanner />
      <Container className="py-16 sm:py-20">
        <SectionHeading
          as="h1"
          eyebrow={ru ? 'Вики' : 'Wikis'}
          title={ru ? 'Независимые пространства знаний' : 'Independent knowledge spaces'}
          description={
            ru
              ? 'У каждой вики своё сообщество, правила и редакционная идентичность при общих основах KUROHA.'
              : "Every wiki has its own community, governance, and editorial identity while sharing KUROHA's foundations."
          }
        />

        <div
          className="mt-8 flex flex-wrap gap-2"
          aria-label={ru ? 'Фильтр вики по категориям' : 'Filter wikis by category'}
        >
          <Link
            href="/wikis"
            aria-current={!activeCategory ? 'page' : undefined}
            className={buttonVariants({
              variant: activeCategory ? 'ghost' : 'secondary',
              size: 'sm',
            })}
          >
            {ru ? 'Все вики' : 'All wikis'}
          </Link>
          {data.categories.map((category) => (
            <Link
              key={category.slug}
              href={`/wikis?category=${category.slug}`}
              aria-current={activeCategory?.slug === category.slug ? 'page' : undefined}
              className={buttonVariants({
                variant: activeCategory?.slug === category.slug ? 'secondary' : 'ghost',
                size: 'sm',
              })}
            >
              {category.name}
            </Link>
          ))}
        </div>

        {wikis.length > 0 ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {wikis.map((wiki) => (
              <WikiCard key={wiki.slug} wiki={wiki} locale={locale} />
            ))}
          </div>
        ) : (
          <div className="mt-8">
            <EmptyState
              icon={<Library className="size-8" aria-hidden="true" />}
              title={
                activeCategory
                  ? ru
                    ? 'В этой категории пока нет вики'
                    : 'No wikis in this category yet'
                  : ru
                    ? 'Публичных вики пока нет'
                    : 'No public wikis yet'
              }
              description={
                activeCategory
                  ? ru
                    ? 'Попробуйте другую категорию или откройте полный каталог.'
                    : 'Try another category or browse the full directory.'
                  : ru
                    ? 'Публичный каталог появится, когда будут подключены аренда и видимость.'
                    : 'The public directory will appear when tenancy and visibility are connected.'
              }
              action={
                <Link href="/wikis" className={buttonVariants({ variant: 'secondary' })}>
                  {ru ? 'Все вики' : 'Browse all wikis'}
                </Link>
              }
            />
          </div>
        )}
      </Container>
    </>
  );
}
