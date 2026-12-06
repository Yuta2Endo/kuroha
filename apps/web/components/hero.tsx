import { ArrowRight, Plus } from 'lucide-react';
import Link from 'next/link';

import { Badge, buttonVariants, Container, EnsoMark } from '@kuroha/ui';
import { t, type Locale } from '@/lib/i18n';

import { SearchForm } from './search-form';

const principles: Record<Locale, string[]> = {
  en: ['Independent spaces', 'Clear governance', 'Built for reading'],
  ru: ['Независимые пространства', 'Прозрачное управление', 'Удобное чтение'],
};

export function Hero({ locale = 'en' }: { locale?: Locale }) {
  return (
    <section className="relative overflow-hidden border-b border-border bg-surface-1">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -right-32 -top-40 size-[32rem] rounded-full bg-accent/10 blur-3xl" />
        <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [background-size:72px_72px] [mask-image:radial-gradient(ellipse_65%_55%_at_75%_10%,black,transparent)]" />
        <EnsoMark
          draw
          className="absolute -right-40 top-1/2 hidden size-[36rem] -translate-y-1/2 text-accent/25 lg:block"
        />
        <div className="absolute -right-24 top-1/2 hidden size-[27rem] -translate-y-1/2 rounded-full border border-border-strong/40 [mask-image:conic-gradient(from_180deg,black_0deg,black_200deg,transparent_245deg)] lg:block" />
      </div>

      <Container className="relative py-20 sm:py-28 lg:py-32">
        <div className="max-w-3xl space-y-7">
          <Badge variant="accent">
            {locale === 'ru' ? 'Независимая сеть вики' : 'Independent wiki network'}
          </Badge>

          <h1 className="font-display text-[2.75rem] font-semibold leading-[0.95] tracking-[var(--tracking-display)] text-text sm:text-6xl lg:text-7xl">
            {locale === 'ru' ? (
              <>
                Знания без <span className="text-accent-text">границ.</span>
              </>
            ) : (
              <>
                Knowledge Without <span className="text-accent-text">Boundaries.</span>
              </>
            )}
          </h1>

          <p className="max-w-xl text-lg leading-relaxed text-text-muted sm:text-xl">
            {locale === 'ru'
              ? 'KUROHA даёт сообществам спокойный и надёжный дом для знаний — с независимыми пространствами, понятным управлением и удобным чтением.'
              : 'KUROHA gives communities a calm, durable home for the knowledge they care about - with independent spaces, clear governance, and an editorial experience built for reading.'}
          </p>

          <div className="max-w-xl pt-1">
            <SearchForm id="hero-search" locale={locale} />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link href="/discover" className={buttonVariants({ size: 'lg' })}>
              {locale === 'ru' ? 'Смотреть вики' : 'Explore wikis'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href="/create" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              <Plus className="size-4" aria-hidden="true" />
              {t(locale, 'nav.createWiki')}
            </Link>
          </div>

          <ul className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-text-subtle">
            {principles[locale].map((item, index) => (
              <li key={item} className="flex items-center gap-3">
                {index > 0 ? (
                  <span aria-hidden="true" className="h-3 w-px bg-border-strong" />
                ) : null}
                {item}
              </li>
            ))}
          </ul>

          <p className="text-xs text-text-subtle">
            {locale === 'ru'
              ? 'В этой превью-версии показан демо-контент. Для просмотра оболочки аккаунт не нужен.'
              : 'Sample content is shown in this preview. No account is required to explore the shell.'}
          </p>
        </div>
      </Container>
    </section>
  );
}
