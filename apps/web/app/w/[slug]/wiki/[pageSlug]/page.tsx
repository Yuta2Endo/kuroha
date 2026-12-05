import { ArrowLeft, CalendarDays, MessageSquare, UserRound } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Badge, buttonVariants, Container } from '@kuroha/ui';

import { WikiThemeShell } from '@/components/wiki/wiki-theme-shell';
import { getPublicFeatures } from '@/lib/platform-api';
import { getPublicPage, getPublicWiki } from '@/lib/wiki-api';
import { getLocale } from '@/lib/locale';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ slug: string; pageSlug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, pageSlug } = await params;
  const article = await getPublicPage(slug, pageSlug).catch(() => null);
  if (!article) {
    return { title: 'Article not found · KUROHA', robots: { index: false, follow: false } };
  }
  return {
    title: `${article.title} · ${slug} · KUROHA`,
    description: article.summary || `Read ${article.title} on ${slug}.`,
    alternates: { canonical: `/w/${slug}/wiki/${pageSlug}` },
    robots: { index: false, follow: false },
  };
}

function formatDate(value: string, locale: 'en' | 'ru'): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value));
}

export default async function WikiArticlePage({ params }: PageProps) {
  const { slug, pageSlug } = await params;
  const locale = await getLocale();
  const ru = locale === 'ru';
  const [wiki, article, features] = await Promise.all([
    getPublicWiki(slug).catch(() => null),
    getPublicPage(slug, pageSlug).catch(() => null),
    getPublicFeatures(slug).catch(() => null),
  ]);

  if (!wiki || !article) {
    notFound();
  }

  return (
    <WikiThemeShell theme={wiki.theme}>
      <Container className="py-10 sm:py-14">
        <Link
          href={`/w/${wiki.slug}`}
          className="inline-flex items-center gap-2 text-sm text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {ru ? 'Назад к ' : 'Back to '}{wiki.name}
        </Link>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <article aria-labelledby="article-title">
            <header className="border-b border-border pb-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent">{ru ? 'Опубликовано' : 'Published'}</Badge>
                <Badge variant="neutral">{ru ? 'Ревизия' : 'Revision'} {article.revisionNumber}</Badge>
                {article.categories.map((category) => (
                  <Badge key={category.id} variant="neutral">
                    {category.name}
                  </Badge>
                ))}
              </div>
              <h1
                id="article-title"
                className="mt-4 font-display text-3xl font-semibold tracking-tight text-text sm:text-4xl"
              >
                {article.title}
              </h1>
              {article.summary ? (
                <p className="mt-3 max-w-3xl text-lg leading-relaxed text-text-muted">
                  {article.summary}
                </p>
              ) : null}
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <UserRound className="size-4" aria-hidden="true" />
                  {article.authorName}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-4" aria-hidden="true" />
                  <time dateTime={article.publishedAt}>{formatDate(article.publishedAt, locale)}</time>
                </span>
                <span>{ru ? 'Язык' : 'Language'}: {article.language}</span>
              </div>
            </header>

            <div
              className="wiki-prose mt-8"
              // The API renders controlled Markdown and sanitizes the HTML before it reaches this page.
              dangerouslySetInnerHTML={{ __html: article.contentHtml }}
            />

            <p className="mt-8 flex flex-wrap items-center gap-3 text-sm">
              {features?.features['community.talk_pages'] !== false ? (
                <Link
                  href={`/w/${slug}/talk/${pageSlug}`}
                  className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-border px-3 py-2 font-medium text-text hover:border-[var(--wiki-accent)] hover:text-[var(--wiki-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <MessageSquare className="size-4" aria-hidden="true" />
                  {ru ? 'Обсудить статью' : 'Discuss this article'}
                </Link>
              ) : null}
            </p>

            {article.tags.length > 0 ? (
              <footer className="mt-10 border-t border-border pt-5">
                <h2 className="text-sm font-medium text-text">{ru ? 'Теги' : 'Tags'}</h2>
                <ul className="mt-2 flex flex-wrap gap-2" aria-label="Article tags">
                  {article.tags.map((tag) => (
                    <li key={tag.id}>
                      <Badge variant="neutral">{tag.name}</Badge>
                    </li>
                  ))}
                </ul>
              </footer>
            ) : null}
          </article>

          <aside className="space-y-6">
            {article.headings.length > 0 ? (
              <nav
                aria-labelledby="article-toc"
                className="rounded-[var(--radius-card)] border border-border bg-surface-1 p-5"
              >
                <h2 id="article-toc" className="font-display text-sm font-semibold text-text">
                  {ru ? 'На этой странице' : 'On this page'}
                </h2>
                <ol className="mt-3 space-y-2 text-sm">
                  {article.headings.map((heading) => (
                    <li key={heading.id} className={heading.level > 2 ? 'pl-3' : undefined}>
                      <a
                        href={`#${heading.id}`}
                        className="text-text-muted underline-offset-4 hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        {heading.text}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            ) : null}

            <div className="rounded-[var(--radius-card)] border border-border bg-surface-1 p-5 text-sm">
              <h2 className="font-display text-base font-semibold text-text">About this Wiki</h2>
              <p className="mt-2 leading-relaxed text-text-muted">{wiki.description}</p>
              <Link
                href={`/w/${wiki.slug}/pages/new`}
                className={`${buttonVariants({ variant: 'secondary', size: 'sm' })} mt-4`}
              >
                Write an article
              </Link>
            </div>
          </aside>
        </div>
      </Container>
    </WikiThemeShell>
  );
}
