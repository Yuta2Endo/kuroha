import type { Metadata } from 'next';
import Link from 'next/link';

import { Container, SectionHeading } from '@kuroha/ui';

import { ModerationQueue } from '@/components/wiki/moderation-queue';
import { createPageMetadata } from '@/lib/metadata';
import { getLocale } from '@/lib/locale';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return createPageMetadata({
    title: `Moderation - ${slug}`,
    description: 'Review reports and record moderation actions.',
    path: `/w/${slug}/moderation`,
  });
}

export default async function ModerationPage({ params }: PageProps) {
  const { slug } = await params;
  const locale = await getLocale();
  const ru = locale === 'ru';
  return (
    <Container className="py-12 sm:py-16">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'Модерация' : 'Moderation'}
        title={ru ? 'Жалобы сообщества' : 'Community reports'}
        description={ru ? 'Проверяйте жалобы на треды и посты, применяйте действия с причиной и сохраняйте аудит.' : 'Review reported threads and posts, apply a reason-coded action, and keep the audit trail intact.'}
      />
      <p className="mt-4 flex flex-wrap gap-4 text-sm">
        <Link
          href={`/w/${slug}/settings`}
          className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {ru ? 'Настройки вики' : 'Wiki settings'}
        </Link>
        <Link
          href={`/w/${slug}`}
          className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {ru ? 'Назад к вики' : 'Back to the Wiki'}
        </Link>
      </p>
      <div className="mt-8">
        <ModerationQueue slug={slug} locale={locale} />
      </div>
    </Container>
  );
}
