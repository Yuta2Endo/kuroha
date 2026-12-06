import { ArrowLeft, BookOpen, ExternalLink, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  Alert,
  Badge,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Container,
  EmptyState,
} from '@kuroha/ui';

import { ArticleRow } from '@/components/article-row';
import { DemoBanner } from '@/components/demo-banner';
import { WikiCard } from '@/components/wiki-card';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';
import {
  getArticlesForWiki,
  getPortalData,
  getWikiBySlug,
  getWikisForCategory,
} from '@/lib/portal-data';

type WikiPageProps = {
  params: Promise<{ slug: string }>;
};

function entryWord(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return 'запись';
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return 'записи';
  }
  return 'записей';
}

export async function generateMetadata({ params }: WikiPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = getPortalData();
  const wiki = getWikiBySlug(data, slug);

  if (!wiki) {
    return createPageMetadata({
      title: 'Wiki not found',
      description: 'The requested wiki is not available in this preview.',
      path: `/wikis/${slug}`,
    });
  }

  return createPageMetadata({
    title: wiki.name,
    description: wiki.description,
    path: `/wikis/${wiki.slug}`,
  });
}

export default async function WikiPage({ params }: WikiPageProps) {
  const { slug } = await params;
  const locale = await getLocale();
  const ru = locale === 'ru';
  const data = getPortalData();
  const wiki = getWikiBySlug(data, slug);

  if (!wiki) {
    notFound();
  }

  const articles = getArticlesForWiki(data, wiki.slug);
  const relatedWikis = getWikisForCategory(data, wiki.categorySlug)
    .filter((item) => item.slug !== wiki.slug)
    .slice(0, 2);

  return (
    <>
      <DemoBanner />
      <Container className="py-10 sm:py-14">
        <Link
          href="/wikis"
          className="inline-flex items-center gap-2 rounded-sm text-sm text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {ru ? 'Все вики' : 'All wikis'}
        </Link>

        <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)] lg:gap-16">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent">{wiki.categoryName}</Badge>
              <Badge variant="neutral">{wiki.language}</Badge>
              <span className="text-xs text-text-subtle">
                {ru ? 'Пример вики' : 'Sample wiki preview'}
              </span>
            </div>

            <h1
              style={{ viewTransitionName: `wiki-title-${wiki.slug}` }}
              className="mt-4 font-display text-4xl font-semibold tracking-tight text-text sm:text-5xl"
            >
              {wiki.name}
            </h1>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-text-muted">
              {wiki.description}
            </p>

            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div>
                <dt className="text-text-subtle">{ru ? 'Статьи' : 'Articles'}</dt>
                <dd className="font-medium text-text">
                  {wiki.articleCount} {ru ? 'в превью' : 'sample'}
                </dd>
              </div>
              <div>
                <dt className="text-text-subtle">{ru ? 'Обновлено' : 'Updated'}</dt>
                <dd className="font-medium text-text">{wiki.updatedAt}</dd>
              </div>
              <div>
                <dt className="text-text-subtle">{ru ? 'Категория' : 'Category'}</dt>
                <dd>
                  <Link
                    href={`/category/${wiki.categorySlug}`}
                    className="rounded-sm font-medium text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    {wiki.categoryName}
                  </Link>
                </dd>
              </div>
            </dl>

            <div className="mt-8">
              <Alert variant="info">
                {ru
                  ? 'Это портальное превью вики. Настоящая домашняя страница вики, редактирование и членство будут доступны на хосте арендатора после утверждения этапов домена и аренды.'
                  : 'This is a portal preview of a wiki. The actual wiki home, editing, and membership live on a tenant host after domain and tenancy stages are approved.'}
              </Alert>
            </div>

            <section aria-labelledby="wiki-articles" className="mt-10">
              <div className="flex items-end justify-between gap-4">
                <h2 id="wiki-articles" className="font-display text-2xl font-semibold text-text">
                  {ru ? 'Примерные статьи' : 'Sample articles'}
                </h2>
                <span className="text-sm text-text-muted">
                  {articles.length} {ru ? entryWord(articles.length) : 'entries'}
                </span>
              </div>

              <div className="mt-4">
                {articles.length > 0 ? (
                  articles.map((article) => (
                    <div key={article.slug} id={article.slug} className="scroll-mt-24">
                      <ArticleRow article={article} showSummary />
                    </div>
                  ))
                ) : (
                  <EmptyState
                    icon={<BookOpen className="size-8" aria-hidden="true" />}
                    title={ru ? 'Публичных статей пока нет' : 'No public articles yet'}
                    description={
                      ru
                        ? 'Опубликованные статьи появятся здесь, когда будет подключён слой контента.'
                        : 'Published articles will appear here when the content layer is connected.'
                    }
                  />
                )}
              </div>
            </section>
          </div>

          <aside className="space-y-6" aria-label={ru ? 'Детали вики' : 'Wiki details'}>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {ru ? 'Домашняя страница вики' : 'Wiki home'}
                </CardTitle>
                <CardDescription>
                  {ru
                    ? 'Маршрутизация арендатора, членство и редактирование намеренно не подключены в этом превью.'
                    : 'Tenant routing, membership, and editing are intentionally not connected in this preview.'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <span
                  aria-disabled="true"
                  className={buttonVariants({
                    variant: 'secondary',
                    className: 'w-full opacity-60',
                  })}
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                  {ru ? 'Открыть вики (не подключено)' : 'Open wiki (not connected)'}
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="size-4 text-accent-text" aria-hidden="true" />
                  {ru ? 'Сообщество' : 'Community'}
                </CardTitle>
                <CardDescription>
                  {ru
                    ? 'Каждая вики определяет свои роли, процесс рецензирования и политику модерации.'
                    : 'Every wiki defines its own roles, review process, and moderation policy.'}
                </CardDescription>
              </CardHeader>
            </Card>

            {relatedWikis.length > 0 ? (
              <section aria-labelledby="related-wikis">
                <h2 id="related-wikis" className="font-display text-xl font-semibold text-text">
                  {ru ? 'Похожие вики' : 'Related wikis'}
                </h2>
                <div className="mt-4 grid gap-4">
                  {relatedWikis.map((related) => (
                    <WikiCard key={related.slug} wiki={related} locale={locale} />
                  ))}
                </div>
              </section>
            ) : null}
          </aside>
        </div>
      </Container>
    </>
  );
}
