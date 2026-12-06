import { Container, Skeleton } from '@kuroha/ui';

import { getLocale } from '@/lib/locale';

export async function PortalLoading({ cards = 4 }: { cards?: number }) {
  const locale = await getLocale();
  const ru = locale === 'ru';

  return (
    <Container className="space-y-8 py-16 sm:py-20" aria-busy="true" aria-live="polite">
      <span className="sr-only">
        {ru ? 'Загрузка содержимого страницы' : 'Loading page content'}
      </span>
      <Skeleton className="h-10 w-2/3 max-w-xl" />
      <Skeleton className="h-5 w-1/2 max-w-lg" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: cards }, (_, index) => (
          <Skeleton key={index} className="h-48" />
        ))}
      </div>
    </Container>
  );
}
