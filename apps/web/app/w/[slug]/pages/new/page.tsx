import type { Metadata } from 'next';
import Link from 'next/link';

import { Container, SectionHeading } from '@kuroha/ui';

import { PageEditor } from '@/components/wiki/page-editor';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return createPageMetadata({
    title: `New page · ${slug}`,
    description: 'Create a Markdown article for this Wiki.',
    path: `/w/${slug}/pages/new`,
  });
}

export default async function NewWikiPage({ params }: PageProps) {
  const { slug } = await params;
  const locale = await getLocale();
  const ru = locale === 'ru';

  return (
    <Container className="py-12 sm:py-16">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'Редактор контента' : 'Content editor'}
        title={ru ? 'Создать страницу' : 'Create a page'}
        description={ru ? 'Напишите черновик в Markdown. Первая ревизия сохранится сразу; публикация сохраняет всю историю ревизий.' : 'Write a controlled Markdown draft. The first revision is stored immediately; publishing keeps every revision intact.'}
      />
      <p className="mt-4 text-sm">
        <Link
          href={`/w/${slug}`}
          className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {ru ? 'Назад к вики' : 'Back to the Wiki'}
        </Link>
      </p>
      <div className="mt-8">
        <PageEditor slug={slug} />
      </div>
    </Container>
  );
}
