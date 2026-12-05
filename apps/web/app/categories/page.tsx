import { Compass } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { buttonVariants, Container, EmptyState, SectionHeading } from '@kuroha/ui';

import { CategoryCard } from '@/components/category-card';
import { DemoBanner } from '@/components/demo-banner';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';
import { getPortalData } from '@/lib/portal-data';

export const metadata: Metadata = createPageMetadata({
  title: 'Categories',
  description: 'Browse public knowledge categories across independent wikis in the KUROHA network.',
  path: '/categories',
});

export default async function CategoriesPage() {
  const locale = await getLocale();
  const ru = locale === 'ru';
  const data = getPortalData();

  return (
    <>
      <DemoBanner />
      <Container className="py-16 sm:py-20">
        <SectionHeading
          as="h1"
          eyebrow={ru ? 'Категории' : 'Categories'}
          title={ru ? 'По темам' : 'Browse by subject'}
          description={
            ru
              ? 'Категории помогают читателям переходить между независимыми вики, не стирая их локальные редакционные решения.'
              : 'Categories help readers move across independent wikis without flattening their local editorial choices.'
          }
        />

        {data.categories.length > 0 ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.categories.map((category) => (
              <CategoryCard key={category.slug} category={category} />
            ))}
          </div>
        ) : (
          <div className="mt-8">
            <EmptyState
              icon={<Compass className="size-8" aria-hidden="true" />}
              title={ru ? 'Категорий пока нет' : 'No categories yet'}
              description={
                ru
                  ? 'Категории появятся, когда будет подключён публичный контент.'
                  : 'Categories will appear when public content is connected.'
              }
              action={
                <Link href="/" className={buttonVariants({ variant: 'secondary' })}>
                  {ru ? 'На главную портала' : 'Back to the portal'}
                </Link>
              }
            />
          </div>
        )}
      </Container>
    </>
  );
}
