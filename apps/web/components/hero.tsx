import { ArrowRight, Plus } from 'lucide-react';
import Link from 'next/link';

import { Badge, buttonVariants, Container } from '@kuroha/ui';
import { t, type Locale } from '@/lib/i18n';

import { SearchForm } from './search-form';

export function Hero({ locale = 'en' }: { locale?: Locale }) {
  return (
    <section className="relative overflow-hidden border-b border-border bg-surface-1">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -top-32 size-96 rounded-full bg-accent/10 blur-3xl"
      />
      <Container className="relative py-20 sm:py-28">
        <div className="max-w-3xl space-y-6">
          <Badge variant="accent">{locale === 'ru' ? 'Независимая сеть вики' : 'Independent wiki network'}</Badge>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-text sm:text-6xl">
            {locale === 'ru' ? (
              <>Знания без <span className="text-accent-text">границ.</span></>
            ) : (
              <>Knowledge Without <span className="text-accent-text">Boundaries.</span></>
            )}
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-text-muted sm:text-xl">
            {locale === 'ru'
              ? 'KUROHA даёт сообществам спокойный и надёжный дом для знаний — с независимыми пространствами, понятным управлением и удобным чтением.'
              : 'KUROHA gives communities a calm, durable home for the knowledge they care about - with independent spaces, clear governance, and an editorial experience built for reading.'}
          </p>

          <div className="max-w-2xl pt-2">
            <SearchForm id="hero-search" locale={locale} />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link href="/discover" className={buttonVariants({ size: 'lg' })}>
              {locale === 'ru' ? 'Смотреть вики' : 'Explore wikis'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href="/create" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              <Plus className="size-4" aria-hidden="true" />
              {t(locale, 'nav.createWiki')}
            </Link>
          </div>

          <p className="text-sm text-text-subtle">
            {locale === 'ru'
              ? 'В этой превью-версии показан демо-контент. Для просмотра оболочки аккаунт не нужен.'
              : 'Sample content is shown in this preview. No account is required to explore the shell.'}
          </p>
        </div>
      </Container>
    </section>
  );
}
