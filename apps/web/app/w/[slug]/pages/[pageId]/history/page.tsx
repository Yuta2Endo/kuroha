import type { Metadata } from 'next';
import Link from 'next/link';

import { Container, SectionHeading } from '@kuroha/ui';

import { PageHistory } from '@/components/wiki/page-history';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

type PageProps = { params: Promise<{ slug: string; pageId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, pageId } = await params;
  return createPageMetadata({
    title: `Page history - ${slug}`,
    description: 'Immutable revision history, line comparison, and restore controls.',
    path: `/w/${slug}/pages/${pageId}/history`,
  });
}

export default async function PageHistoryPage({ params }: PageProps) {
  const { slug, pageId } = await params;
  const locale = await getLocale();
  const ru = locale === 'ru';

  return (
    <Container className="py-12 sm:py-16">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'История ревизий' : 'Revision history'}
        title={ru ? 'Каждая ревизия сохраняется' : 'Every revision is preserved'}
        description={ru ? 'Опубликованные ревизии неизменяемы. Восстановление старой ревизии создаёт новую рабочую ревизию и сохраняет аудит-след.' : 'Published revisions are immutable. Restoring an older revision creates a new working revision and leaves the audit trail intact.'}
      />
      <p className="mt-4 text-sm">
        <Link
          href={`/w/${slug}/pages/${pageId}/edit`}
          className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {ru ? 'Назад к редактору' : 'Back to the editor'}
        </Link>
      </p>
      <div className="mt-8">
        <PageHistory slug={slug} pageId={pageId} locale={locale} />
      </div>
    </Container>
  );
}
