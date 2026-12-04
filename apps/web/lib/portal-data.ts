import {
  demoArticles,
  demoCategories,
  demoCommunityHighlights,
  demoWikis,
  type DemoArticle,
  type DemoCategory,
  type DemoHighlight,
  type DemoWiki,
} from './demo-data';
import { isDemoMode } from './env';

export type PortalWiki = DemoWiki & {
  articleCount: number;
};

export type PortalArticle = DemoArticle;

export type PortalCategory = DemoCategory & {
  wikiCount: number;
  articleCount: number;
};

export type PortalHighlight = DemoHighlight;

export type PortalData = {
  demo: boolean;
  wikis: PortalWiki[];
  articles: PortalArticle[];
  categories: PortalCategory[];
  highlights: PortalHighlight[];
};

export type SearchResults = {
  wikis: PortalWiki[];
  articles: PortalArticle[];
  categories: PortalCategory[];
  total: number;
};

export type Page<T> = {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
};

export const emptyPortalData: PortalData = {
  demo: false,
  wikis: [],
  articles: [],
  categories: [],
  highlights: [],
};

export function getPortalData(): PortalData {
  if (!isDemoMode) {
    return emptyPortalData;
  }

  const wikis: PortalWiki[] = demoWikis.map((wiki) => ({
    ...wiki,
    articleCount: demoArticles.filter((article) => article.wikiSlug === wiki.slug).length,
  }));

  const categories: PortalCategory[] = demoCategories.map((category) => ({
    ...category,
    wikiCount: wikis.filter((wiki) => wiki.categorySlug === category.slug).length,
    articleCount: demoArticles.filter((article) => article.categorySlug === category.slug).length,
  }));

  return {
    demo: true,
    wikis,
    articles: demoArticles,
    categories,
    highlights: demoCommunityHighlights,
  };
}

export function getFeaturedWikis(data: PortalData, limit = 4): PortalWiki[] {
  const featured = data.wikis.filter((wiki) => wiki.featured);
  return (featured.length > 0 ? featured : data.wikis).slice(0, limit);
}

export function getTrendingArticles(data: PortalData, limit = 4): PortalArticle[] {
  return data.articles
    .filter((article) => article.trendingRank !== undefined)
    .sort((a, b) => (a.trendingRank ?? 0) - (b.trendingRank ?? 0))
    .slice(0, limit);
}

export function getRecentArticles(data: PortalData, limit = 4): PortalArticle[] {
  return [...data.articles].sort((a, b) => a.updatedOrder - b.updatedOrder).slice(0, limit);
}

export function getWikiBySlug(data: PortalData, slug: string): PortalWiki | undefined {
  return data.wikis.find((wiki) => wiki.slug === slug);
}

export function getCategoryBySlug(data: PortalData, slug: string): PortalCategory | undefined {
  return data.categories.find((category) => category.slug === slug);
}

export function getArticlesForWiki(data: PortalData, wikiSlug: string): PortalArticle[] {
  return data.articles
    .filter((article) => article.wikiSlug === wikiSlug)
    .sort((a, b) => a.updatedOrder - b.updatedOrder);
}

export function getWikisForCategory(data: PortalData, categorySlug: string): PortalWiki[] {
  return data.wikis.filter((wiki) => wiki.categorySlug === categorySlug);
}

export function getArticlesForCategory(data: PortalData, categorySlug: string): PortalArticle[] {
  return data.articles
    .filter((article) => article.categorySlug === categorySlug)
    .sort((a, b) => a.updatedOrder - b.updatedOrder);
}

export function searchPortal(data: PortalData, rawQuery: string): SearchResults {
  const query = rawQuery.trim().toLowerCase();

  if (!query) {
    return { wikis: [], articles: [], categories: [], total: 0 };
  }

  const matches = (value: string) => value.toLowerCase().includes(query);

  const wikis = data.wikis.filter(
    (wiki) => matches(wiki.name) || matches(wiki.description) || matches(wiki.categoryName),
  );

  const articles = data.articles.filter(
    (article) =>
      matches(article.title) ||
      matches(article.summary) ||
      matches(article.wikiName) ||
      matches(article.categoryName),
  );

  const categories = data.categories.filter(
    (category) => matches(category.name) || matches(category.description),
  );

  return {
    wikis,
    articles,
    categories,
    total: wikis.length + articles.length + categories.length,
  };
}

export function paginate<T>(items: T[], requestedPage: number, pageSize = 6): Page<T> {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(Math.max(1, Math.trunc(requestedPage) || 1), totalPages);
  const start = (page - 1) * pageSize;

  return {
    items: items.slice(start, start + pageSize),
    page,
    pageSize,
    totalItems,
    totalPages,
    hasPrevious: page > 1,
    hasNext: page < totalPages,
  };
}

export function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number.parseInt(raw ?? '1', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}
