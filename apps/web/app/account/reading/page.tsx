import type { Metadata } from 'next';

import { Container } from '@kuroha/ui';

import { ReadingList } from '@/components/reading-list';
import { getLocale } from '@/lib/locale';

export const metadata: Metadata = {
  title: 'My reading · KUROHA',
  description: 'Bookmarks and reading history saved on this device.',
  robots: { index: false, follow: false },
};

export default async function ReadingPage() {
  const locale = await getLocale();
  const ru = locale === 'ru';

  return (
    <Container className="py-16 sm:py-20">
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-text">
          {ru ? 'Аккаунт' : 'Account'}
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          {ru ? 'Моё чтение' : 'My reading'}
        </h1>
        <p className="text-text-muted">
          {ru
            ? 'Закладки и последняя открытая статья. Данные хранятся только в этом браузере.'
            : 'Bookmarks and the last article you opened. Everything is stored in this browser only.'}
        </p>
      </header>
      <ReadingList locale={locale} className="mt-10" />
    </Container>
  );
}
