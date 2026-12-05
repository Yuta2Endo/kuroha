import type { Metadata } from 'next';

import { Container, SectionHeading } from '@kuroha/ui';

import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { createPageMetadata } from '@/lib/metadata';
import { t } from '@/lib/i18n';
import { getLocale } from '@/lib/locale';

export const metadata: Metadata = createPageMetadata({
  title: 'Reset password',
  description: 'Set a new password for your KUROHA account.',
  path: '/reset-password',
});

export default async function ResetPasswordPage() {
  const locale = await getLocale();
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={t(locale, 'nav.account')}
        title={t(locale, 'auth.resetTitle')}
        description={t(locale, 'auth.resetDesc')}
      />
      <div className="mt-8">
        <ResetPasswordForm locale={locale} />
      </div>
    </Container>
  );
}
