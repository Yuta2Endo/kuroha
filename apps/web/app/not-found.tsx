import Link from 'next/link';

import { buttonVariants, Container, EnsoMark } from '@kuroha/ui';

import { getLocale } from '@/lib/locale';

export default async function NotFound() {
  const locale = await getLocale();
  const ru = locale === 'ru';

  return (
    <Container className="flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <div className="relative mb-8 flex size-40 items-center justify-center">
        <EnsoMark className="absolute inset-0 size-full text-accent/30" />
        <span className="font-display text-5xl font-semibold tracking-tight text-text">404</span>
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-text">
        {ru ? 'Потерянная страница' : 'Lost page'}
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        {ru ? 'Этой страницы здесь нет.' : 'This page isn’t here.'}
      </h1>
      <p className="mt-3 max-w-md text-text-muted">
        {ru
          ? 'Адрес мог измениться, или страница переехала в другую вики. Загляните на портал или поищите то, что читали.'
          : 'The address may have changed, or the page moved to another wiki. Try the portal, or search for what you were reading.'}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonVariants()}>
          {ru ? 'Вернуться на портал' : 'Back to the portal'}
        </Link>
        <Link href="/search" className={buttonVariants({ variant: 'secondary' })}>
          {ru ? 'Поиск' : 'Search'}
        </Link>
      </div>
    </Container>
  );
}
