import { BookOpen, Compass, PenLine, Search, Settings2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  Alert,
  Badge,
  buttonVariants,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Container,
  EmptyState,
} from '@kuroha/ui';

import { WikiThemeShell } from '@/components/wiki/wiki-theme-shell';
import { getPublicWiki, listPublicPages } from '@/lib/wiki-api';
import { getLocale } from '@/lib/locale';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const wiki = await getPublicWiki(slug).catch(() => null);

  return {
    title: wiki ? `${wiki.name} · KUROHA` : 'Wiki not found · KUROHA',
    description: wiki?.description || 'A KUROHA independent Wiki.',
    robots: { index: false, follow: false },
  };
}

export default async function WikiHomePage({ params }: PageProps) {
  const { slug } = await params;
  const locale = await getLocale();
  const ru = locale === 'ru';
  const [wiki, pages] = await Promise.all([
    getPublicWiki(slug),
    listPublicPages(slug).catch(() => []),
  ]);

  if (!wiki) {
    notFound();
  }

  return (
    <WikiThemeShell theme={wiki.theme}>
      <div className="border-b border-border bg-surface-1">
        <Container className="py-10 sm:py-14">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div
                className="flex size-14 shrink-0 items-center justify-center rounded-[var(--radius-card)] text-xl font-semibold text-[var(--wiki-accent-contrast)]"
                style={{ backgroundColor: 'var(--wiki-accent)' }}
                aria-hidden="true"
              >
                {wiki.name.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--wiki-accent)]">
                  {ru ? 'Независимая вики' : 'Independent Wiki'}
                </p>
                <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-text sm:text-4xl">
                  {wiki.name}
                </h1>
                <p className="mt-2 max-w-2xl text-base leading-relaxed text-text-muted">
                  {wiki.description ||
                    (ru
                      ? 'Эта вики готовит публичное описание.'
                      : 'This Wiki is preparing its public introduction.')}
                </p>
                <dl className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-text-subtle">
                  <div className="flex items-baseline gap-1.5">
                    <dt>{ru ? 'Страниц' : 'Pages'}</dt>
                    <dd className="font-display text-base font-semibold tabular-nums text-text">
                      {pages.length}
                    </dd>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <dt>{ru ? 'Язык' : 'Locale'}</dt>
                    <dd className="text-text">{wiki.defaultLocale}</dd>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <dt>{ru ? 'Видимость' : 'Visibility'}</dt>
                    <dd className="capitalize text-text">{wiki.visibility}</dd>
                  </div>
                </dl>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">{ru ? 'Активна' : 'Active'}</Badge>
              <Badge variant={wiki.visibility === 'public' ? 'neutral' : 'warning'}>
                {wiki.visibility}
              </Badge>
            </div>
          </div>

          <nav aria-label="Wiki" className="mt-8 flex flex-wrap gap-2 border-t border-border pt-4">
            <Link
              href={`/w/${wiki.slug}`}
              aria-current="page"
              className="rounded-[var(--radius-control)] bg-[var(--wiki-accent-soft)] px-3 py-2 text-sm font-medium text-[var(--wiki-accent)]"
            >
              Overview
            </Link>
            <Link
              href={`/w/${wiki.slug}/search`}
              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
              <Search className="size-4" aria-hidden="true" />
              {ru ? 'Поиск' : 'Search'}
            </Link>
            <Link
              href={`/w/${wiki.slug}/pages/new`}
              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
              <PenLine className="size-4" aria-hidden="true" />
              {ru ? 'Новая страница' : 'New page'}
            </Link>
            <Link
              href={`/w/${wiki.slug}/settings`}
              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
              <Settings2 className="size-4" aria-hidden="true" />
              {ru ? 'Настройки' : 'Settings'}
            </Link>
          </nav>
        </Container>
      </div>

      <Container className="grid gap-8 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-8">
          <Alert variant="info">
            {ru
              ? 'Эта вики подключена к движку контента. Публикации используют контролируемый Markdown и серверную санитизацию; медиа и обсуждения будут добавлены на следующих одобренных этапах.'
              : 'This Wiki is connected to the content engine. Published articles use controlled Markdown and server-side sanitization; media and discussions arrive in later approved stages.'}
          </Alert>

          <section aria-labelledby="wiki-about">
            <h2 id="wiki-about" className="font-display text-xl font-semibold text-text">
              {ru ? 'Об этой вики' : 'About this Wiki'}
            </h2>
            <Card className="mt-4">
              <CardContent className="space-y-3 p-6 text-sm leading-relaxed text-text-muted">
                <p>
                  {ru
                    ? `${wiki.name} — независимая вики KUROHA. Сообщество определит редакционные рамки, роли и публичный контент.`
                    : `${wiki.name} is an independent KUROHA Wiki. Its community will define the editorial scope, roles, and public content.`}
                </p>
                <p>
                  {ru ? 'Язык по умолчанию' : 'Default locale'}:{' '}
                  <span className="text-text">{wiki.defaultLocale}</span>.
                  {ru ? 'Видимость' : 'Visibility'}:{' '}
                  <span className="text-text">{wiki.visibility}</span>.
                </p>
              </CardContent>
            </Card>
          </section>

          <section id="articles" aria-labelledby="wiki-articles">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="wiki-articles" className="font-display text-xl font-semibold text-text">
                  Published articles
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  Public, published revisions from this Wiki.
                </p>
              </div>
              <Link
                href={`/w/${wiki.slug}/pages/new`}
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                <PenLine className="size-4" aria-hidden="true" />
                New page
              </Link>
            </div>

            {pages.length > 0 ? (
              <ol className="mt-6 space-y-0 border-l border-border pl-5">
                {pages.map((page) => (
                  <li key={page.id} className="relative pb-6 last:pb-0">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[1.5rem] top-2 size-2 rounded-full border border-accent bg-bg"
                    />
                    <Link
                      href={`/w/${wiki.slug}/wiki/${page.slug}`}
                      className="group block rounded-[var(--radius-control)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
                    >
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className="font-medium text-text transition-colors group-hover:text-accent-text">
                          {page.title}
                        </span>
                        <time
                          dateTime={page.updatedAt}
                          className="text-xs tabular-nums text-text-subtle"
                        >
                          {new Date(page.updatedAt).toLocaleDateString(locale, {
                            dateStyle: 'medium',
                          })}
                        </time>
                      </span>
                      {page.summary ? (
                        <span className="mt-1 block text-sm leading-relaxed text-text-muted">
                          {page.summary}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="mt-4">
                <EmptyState
                  icon={<BookOpen className="size-8" aria-hidden="true" />}
                  title="No published articles yet"
                  description="Create a draft, submit it for review, and publish it to make it visible here."
                  action={
                    <Link
                      href={`/w/${wiki.slug}/pages/new`}
                      className={buttonVariants({ variant: 'primary', size: 'sm' })}
                    >
                      Create the first page
                    </Link>
                  }
                />
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Wiki details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-text-muted">Slug</span>
                <span className="text-text">{wiki.slug}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-text-muted">Theme</span>
                <span className="capitalize text-text">{wiki.theme.accent}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-text-muted">Mode</span>
                <span className="capitalize text-text">{wiki.theme.colorMode}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contribute</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-text-muted">
              <p>Membership and editing are managed by this Wiki. Sign in to review your access.</p>
              <Link href="/login" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
                <Compass className="size-4" aria-hidden="true" />
                Sign in
              </Link>
            </CardContent>
          </Card>
        </aside>
      </Container>
    </WikiThemeShell>
  );
}
