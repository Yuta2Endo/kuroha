import type { Metadata } from 'next';

import { Container, SectionHeading } from '@kuroha/ui';

import { RegisterForm } from '@/components/auth/register-form';
import { createPageMetadata } from '@/lib/metadata';
import { t } from '@/lib/i18n';
import { getLocale } from '@/lib/locale';

export const metadata: Metadata = createPageMetadata({
  title: 'Create account',
  description: 'Create a KUROHA account with a verified email address.',
  path: '/register',
});

export default async function RegisterPage() {
  const locale = await getLocale();
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={t(locale, 'nav.account')}
        title={t(locale, 'auth.registerTitle')}
        description={t(locale, 'auth.registerDesc')}
      />
      <div className="mt-8">
        <RegisterForm locale={locale} />
      </div>
    </Container>
  );
}
