import {
  ArrowRight,
  Clock3,
  Compass,
  Library,
  Plus,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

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
  EnsoMark,
  SectionHeading,
} from '@kuroha/ui';

import { ArticleRow } from '@/components/article-row';
import { CategoryPill } from '@/components/category-pill';
import { DemoBanner } from '@/components/demo-banner';
import { Hero } from '@/components/hero';
import { WikiCard } from '@/components/wiki-card';
import { WikiSpotlight } from '@/components/wiki-spotlight';
import { createPageMetadata } from '@/lib/metadata';
import { getLocale } from '@/lib/locale';
import {
  getFeaturedWikis,
  getPortalData,
  getRecentArticles,
  getTrendingArticles,
} from '@/lib/portal-data';

export const metadata: Metadata = createPageMetadata({
  title: 'Knowledge Without Boundaries.',
  description:
    'KUROHA is a network of independent, community-maintained wikis for knowledge that deserves a home.',
  path: '/',
});

export default async function HomePage() {
  const locale = await getLocale();
  const ru = locale === 'ru';
  const data = getPortalData();
  const featuredWikis = getFeaturedWikis(data);
  const trendingArticles = getTrendingArticles(data);
  const recentArticles = getRecentArticles(data);

  return (
    <>
      <DemoBanner />
      <Hero locale={locale} />

      <Container className="space-y-20 py-16 sm:py-20">
        {!data.demo ? (
          <Alert variant="info">
            {ru
              ? 'Контент портала не подключён в этой сборке. Макет и пустые состояния готовы к подключению публичного слоя данных.'
              : 'Portal content is not connected in this build. The layout and empty states are ready for the public data layer.'}
          </Alert>
        ) : null}

        <section aria-labelledby="featured-wikis">
          <SectionHeading
            id="featured-wikis"
            eyebrow={ru ? 'Подборка' : 'Featured'}
            title={
              ru ? 'Независимые вики, которые стоит изучить' : 'Independent wikis worth exploring'
            }
            description={
              ru
                ? 'Пример сообществ, для которых создан KUROHA.'
                : 'A sample of the kinds of communities KUROHA is designed to host.'
            }
            action={
              featuredWikis.length > 0 ? (
                <Link href="/wikis" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                  {ru ? 'Все вики' : 'View all wikis'}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              ) : undefined
            }
          />
          {featuredWikis.length > 0 ? (
            <div className="mt-8 space-y-5">
              {featuredWikis[0] ? <WikiSpotlight wiki={featuredWikis[0]} locale={locale} /> : null}
              {featuredWikis.length > 1 ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {featuredWikis.slice(1).map((wiki) => (
                    <WikiCard key={wiki.slug} wiki={wiki} locale={locale} />
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mt-8">
              <EmptyState
                icon={<Library className="size-8" aria-hidden="true" />}
                title={ru ? 'Публичных вики пока нет' : 'No public wikis yet'}
                description={
                  ru
                    ? 'Подборка появится здесь, когда будет подключён публичный каталог.'
                    : 'Featured wikis will appear here once public discovery is connected.'
                }
                action={
                  <Link href="/about" className={buttonVariants({ variant: 'secondary' })}>
                    {ru ? 'О KUROHA' : 'Learn about KUROHA'}
                  </Link>
                }
              />
            </div>
          )}
        </section>

        <section aria-labelledby="explore-categories">
          <SectionHeading
            id="explore-categories"
            eyebrow={ru ? 'Обзор' : 'Explore'}
            title={ru ? 'Найдите тему, которая вас увлечёт' : 'Find a subject that pulls you in'}
            description={
              ru
                ? 'Просматривайте категории и переходите в вики, когда они подключены.'
                : 'Browse sample categories, then follow the links into a wiki when they are connected.'
            }
            action={
              data.categories.length > 0 ? (
                <Link
                  href="/categories"
                  className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                >
                  <Compass className="size-4" aria-hidden="true" />
                  {ru ? 'Все категории' : 'All categories'}
                </Link>
              ) : undefined
            }
          />
          {data.categories.length > 0 ? (
            <div className="mt-8 flex flex-wrap gap-3">
              {data.categories.map((category) => (
                <CategoryPill key={category.slug} category={category} locale={locale} />
              ))}
            </div>
          ) : (
            <div className="mt-8">
              <EmptyState
                icon={<Compass className="size-8" aria-hidden="true" />}
                title={ru ? 'Категории пока недоступны' : 'Categories are not available yet'}
                description={
                  ru
                    ? 'Навигация по темам появится, когда будет подключён публичный контент.'
                    : 'Subject browsing will return when public content is connected.'
                }
              />
            </div>
          )}
        </section>

        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          <section aria-labelledby="trending-articles">
            <SectionHeading
              id="trending-articles"
              eyebrow={ru ? 'Популярное' : 'Trending'}
              title={ru ? 'Что читают сейчас' : 'What readers are exploring'}
              description={
                ru
                  ? 'Примеры статей с прозрачной неперсонализированной сортировкой.'
                  : 'Sample articles with transparent, non-personalized ordering.'
              }
            />
            <div className="mt-6">
              {trendingArticles.length > 0 ? (
                trendingArticles.map((article) => (
                  <ArticleRow key={article.slug} article={article} />
                ))
              ) : (
                <EmptyState
                  icon={<TrendingUp className="size-8" aria-hidden="true" />}
                  title={ru ? 'Пока нет популярных статей' : 'No trending articles yet'}
                  description={
                    ru
                      ? 'Для подборки нужны прозрачные сигналы ранжирования и публичный контент.'
                      : 'Trending placements require transparent ranking signals and public content.'
                  }
                />
              )}
            </div>
          </section>

          <section aria-labelledby="recent-articles">
            <SectionHeading
              id="recent-articles"
              eyebrow={ru ? 'Недавно обновлено' : 'Recently updated'}
              title={ru ? 'Свежее от сообщества' : 'Fresh from the community'}
              description={
                ru ? 'Примеры обновлений из публичных вики.' : 'Sample updates from public wikis.'
              }
            />
            <div className="mt-6">
              {recentArticles.length > 0 ? (
                recentArticles.map((article) => <ArticleRow key={article.slug} article={article} />)
              ) : (
                <EmptyState
                  icon={<Clock3 className="size-8" aria-hidden="true" />}
                  title={ru ? 'Пока нет свежих обновлений' : 'No recent updates yet'}
                  description={
                    ru
                      ? 'Недавние публичные изменения появятся здесь после подключения контента.'
                      : 'Recent public changes will appear here when the content layer is connected.'
                  }
                />
              )}
            </div>
          </section>
        </div>

        <section aria-labelledby="community-highlights">
          <SectionHeading
            id="community-highlights"
            eyebrow={ru ? 'Сообщество' : 'Community'}
            title={ru ? 'Люди, которые сохраняют знания' : 'People making knowledge last'}
            description={
              ru
                ? 'Примеры того, как участники могут сотрудничать.'
                : 'Sample activities that show how contributors can collaborate.'
            }
            action={
              data.highlights.length > 0 ? (
                <Link
                  href="/community"
                  className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                >
                  <Users className="size-4" aria-hidden="true" />
                  {ru ? 'В сообщество' : 'Visit community'}
                </Link>
              ) : undefined
            }
          />
          {data.highlights.length > 0 ? (
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {data.highlights.map((highlight) => (
                <Card key={highlight.title}>
                  <CardHeader>
                    <Badge variant="neutral">{highlight.meta}</Badge>
                    <CardTitle className="text-base">{highlight.title}</CardTitle>
                    <CardDescription>{highlight.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <Link
                      href={highlight.href}
                      className="rounded-sm text-sm font-medium text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {ru ? 'Подробнее' : 'Read more'}
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="mt-8">
              <EmptyState
                icon={<Users className="size-8" aria-hidden="true" />}
                title={
                  ru
                    ? 'Активность сообщества пока недоступна'
                    : 'Community activity is not available yet'
                }
                description={
                  ru
                    ? 'Публичные события сообщества появятся после подключения identity и модерации.'
                    : 'Public community highlights will appear after identity and moderation are connected.'
                }
              />
            </div>
          )}
        </section>

        <section
          aria-labelledby="create-wiki-cta"
          className="relative overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface-1"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute -right-24 -top-32 size-80 rounded-full bg-accent/10 blur-3xl" />
            <EnsoMark className="absolute -bottom-40 -right-10 size-96 text-accent/20" />
          </div>
          <div className="relative grid gap-6 p-8 sm:p-10 lg:grid-cols-[1.5fr_1fr] lg:items-center">
            <div className="space-y-3">
              <Badge variant="accent">
                <Sparkles className="mr-1 size-3.5" aria-hidden="true" />
                {ru ? 'Создать вики' : 'Start a wiki'}
              </Badge>
              <h2
                id="create-wiki-cta"
                className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl"
              >
                {ru ? 'Дайте сообществу знаний дом.' : 'Bring a knowledge community home.'}
              </h2>
              <p className="max-w-xl text-base text-text-muted">
                {ru
                  ? 'Независимые пространства, понятные роли и редакционный процесс для тех, кому важна точность знаний.'
                  : 'Independent spaces, clear roles, and an editorial workflow designed for people who care about the record they leave behind.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link href="/create" className={buttonVariants({ size: 'lg' })}>
                {ru ? 'Создать вики' : 'Create a Wiki'}
                <Plus className="size-4" aria-hidden="true" />
              </Link>
              <Link href="/about" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                {ru ? 'Подробнее' : 'Learn more'}
              </Link>
            </div>
          </div>
        </section>
      </Container>
    </>
  );
}
