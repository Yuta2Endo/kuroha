import type { Metadata } from 'next';

import { Container, SectionHeading } from '@kuroha/ui';

import { LoginForm } from '@/components/auth/login-form';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Sign in',
  description: 'Sign in to your KUROHA account.',
  path: '/login',
});

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ verified?: string }>;
}) {
  const params = await searchParams;
  const locale = await getLocale();
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow={locale === 'ru' ? 'Аккаунт' : 'Account'}
        title={locale === 'ru' ? 'Вход' : 'Sign in'}
        description={
          locale === 'ru'
            ? 'Используйте подтверждённый аккаунт KUROHA. Сессии хранятся на сервере, их можно просмотреть или отозвать на странице аккаунта.'
            : 'Use your verified KUROHA account. Sessions are stored server-side and can be reviewed or revoked from your account page.'
        }
      />
      <div className="mt-8">
        <LoginForm verified={params.verified === '1'} locale={locale} />
      </div>
    </Container>
  );
}
