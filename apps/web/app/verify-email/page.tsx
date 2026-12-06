import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Alert, Container, SectionHeading } from '@kuroha/ui';

import { VerifyEmailPanel } from '@/components/auth/verify-email-panel';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Verify email',
  description: 'Verify the email address for your KUROHA account.',
  path: '/verify-email',
});

export default async function VerifyEmailPage() {
  const locale = await getLocale();
  const ru = locale === 'ru';
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={ru ? 'Аккаунт' : 'Account'}
        title={ru ? 'Подтверждение email' : 'Verify email'}
        description={
          ru
            ? 'Ссылки подтверждения одноразовые и действуют 24 часа.'
            : 'Verification links are single-use and expire after 24 hours.'
        }
      />
      <div className="mt-8">
        <Suspense
          fallback={
            <Alert variant="info">
              {ru ? 'Проверяем адрес электронной почты…' : 'Verifying your email address…'}
            </Alert>
          }
        >
          <VerifyEmailPanel locale={locale} />
        </Suspense>
      </div>
    </Container>
  );
}
