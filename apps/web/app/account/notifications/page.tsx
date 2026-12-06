import type { Metadata } from 'next';
import Link from 'next/link';

import { Container, SectionHeading } from '@kuroha/ui';

import { NotificationCenter } from '@/components/account/notification-center';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

export async function generateMetadata(): Promise<Metadata> {
  return createPageMetadata({
    title: 'Notifications',
    description: 'Review replies and moderation updates for your KUROHA account.',
    path: '/account/notifications',
  });
}

export default async function NotificationsPage() {
  const locale = await getLocale();
  const ru = locale === 'ru';
  return (
    <Container className="py-12 sm:py-16">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'Аккаунт' : 'Account'}
        title={ru ? 'Уведомления' : 'Notifications'}
        description={
          ru
            ? 'Ответы в ваших обсуждениях и действия модерации, затрагивающие ваш контент.'
            : 'Replies to your discussions and moderation actions that affect your content.'
        }
      />
      <p className="mt-4 text-sm">
        <Link
          href="/account"
          className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {ru ? 'Назад к настройкам аккаунта' : 'Back to account settings'}
        </Link>
      </p>
      <div className="mt-8">
        <NotificationCenter locale={locale} />
      </div>
    </Container>
  );
}
