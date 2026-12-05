import type { Metadata } from 'next';

import { Container, SectionHeading } from '@kuroha/ui';

import { AccountPanel } from '@/components/auth/account-panel';
import { t } from '@/lib/i18n';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Your account',
  description: 'Manage your KUROHA profile, preferences, and active sessions.',
  path: '/account',
});

export default async function AccountPage() {
  const locale = await getLocale();
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={locale === 'ru' ? 'Аккаунт' : 'Account'}
        title={t(locale, 'account.title')}
        description={t(locale, 'account.subtitle')}
      />
      <div className="mt-8">
        <AccountPanel locale={locale} />
      </div>
    </Container>
  );
}
