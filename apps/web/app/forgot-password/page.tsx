import type { Metadata } from 'next';

import { Container, SectionHeading } from '@kuroha/ui';

import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { createPageMetadata } from '@/lib/metadata';
import { t } from '@/lib/i18n';
import { getLocale } from '@/lib/locale';

export const metadata: Metadata = createPageMetadata({
  title: 'Forgot password',
  description: 'Request a password recovery link for your KUROHA account.',
  path: '/forgot-password',
});

export default async function ForgotPasswordPage() {
  const locale = await getLocale();
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={t(locale, 'nav.account')}
        title={t(locale, 'auth.forgotTitle')}
        description={t(locale, 'auth.forgotDesc')}
      />
      <div className="mt-8">
        <ForgotPasswordForm locale={locale} />
      </div>
    </Container>
  );
}
