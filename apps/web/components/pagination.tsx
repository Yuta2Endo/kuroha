import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';

import type { Locale } from '@/lib/i18n';

import { buttonVariants, cn } from '@kuroha/ui';

export type PaginationProps = {
  basePath: string;
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  itemLabel?: string;
  locale?: Locale;
};

export function Pagination({
  basePath,
  page,
  totalPages,
  totalItems,
  pageSize,
  itemLabel = 'items',
  locale = 'en',
}: PaginationProps) {
  const ru = locale === 'ru';
  const firstItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalItems);

  return (
    <nav
      aria-label={ru ? 'Пагинация' : 'Pagination'}
      className="mt-8 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-text-muted" aria-live="polite">
        {totalItems === 0
          ? ru
            ? `Нет ${itemLabel}`
            : `No ${itemLabel}`
          : ru
            ? `Показано ${firstItem}–${lastItem} из ${totalItems} ${itemLabel}`
            : `Showing ${firstItem}–${lastItem} of ${totalItems} ${itemLabel}`}
      </p>

      {totalPages > 1 ? (
        <div className="flex items-center gap-3">
          {page > 1 ? (
            <Link
              href={`${basePath}?page=${page - 1}`}
              rel="prev"
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              {ru ? 'Назад' : 'Previous'}
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className={cn(
                buttonVariants({ variant: 'secondary', size: 'sm' }),
                'pointer-events-none opacity-50',
              )}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              {ru ? 'Назад' : 'Previous'}
            </span>
          )}

          <span className="text-sm text-text-muted">
            {ru ? `Страница ${page} из ${totalPages}` : `Page ${page} of ${totalPages}`}
          </span>

          {page < totalPages ? (
            <Link
              href={`${basePath}?page=${page + 1}`}
              rel="next"
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              {ru ? 'Вперёд' : 'Next'}
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className={cn(
                buttonVariants({ variant: 'secondary', size: 'sm' }),
                'pointer-events-none opacity-50',
              )}
            >
              {ru ? 'Вперёд' : 'Next'}
              <ChevronRight className="size-4" aria-hidden="true" />
            </span>
          )}
        </div>
      ) : null}
    </nav>
  );
}
