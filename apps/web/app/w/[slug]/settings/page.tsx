import type { Metadata } from 'next';
import Link from 'next/link';

import { Container, SectionHeading } from '@kuroha/ui';

import { WikiSettings } from '@/components/wiki/wiki-settings';
import { createPageMetadata } from '@/lib/metadata';
import { getLocale } from '@/lib/locale';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return createPageMetadata({
    title: `Settings · ${slug}`,
    description: 'Manage Wiki identity, visibility, and theme.',
    path: `/w/${slug}/settings`,
  });
}

export default async function WikiSettingsPage({ params }: PageProps) {
  const { slug } = await params;
  const locale = await getLocale();
  const ru = locale === 'ru';

  return (
    <Container className="py-12 sm:py-16">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'Настройки вики' : 'Wiki settings'}
        title={ru ? 'Управление этой вики' : 'Manage this Wiki'}
        description={
          ru
            ? 'Управление названием, видимостью и темой оформления. Доступно владельцу и администраторам.'
            : 'Owner and administrator controls for identity, visibility, and the constrained theme palette.'
        }
      />
      <p className="mt-4 flex flex-wrap gap-4 text-sm">
        <Link
          href={`/w/${slug}`}
          className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {ru ? 'Назад к вики' : 'Back to the Wiki'}
        </Link>
        <Link
          href={`/w/${slug}/moderation`}
          className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {ru ? 'Очередь модерации' : 'Moderation queue'}
        </Link>
      </p>
      <div className="mt-8">
        <WikiSettings slug={slug} locale={locale} />
      </div>
    </Container>
  );
}
