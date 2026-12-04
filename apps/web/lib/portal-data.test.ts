import { describe, expect, it } from 'vitest';

import {
  getFeaturedWikis,
  getPortalData,
  getRecentArticles,
  getTrendingArticles,
  paginate,
  parsePage,
  searchPortal,
} from './portal-data';

describe('portal data', () => {
  it('returns clearly marked sample data outside production', () => {
    const data = getPortalData();

    expect(data.demo).toBe(true);
    expect(data.wikis.length).toBeGreaterThan(0);
    expect(data.categories.length).toBeGreaterThan(0);
    expect(getFeaturedWikis(data)).toHaveLength(4);
  });

  it('searches wikis, articles, and categories case-insensitively', () => {
    const data = getPortalData();
    const results = searchPortal(data, 'ANIM');

    expect(results.wikis.some((wiki) => wiki.slug === 'anime-archive')).toBe(true);
    expect(results.articles.some((article) => article.wikiSlug === 'anime-archive')).toBe(true);
    expect(results.categories.some((category) => category.slug === 'animation')).toBe(true);
    expect(results.total).toBeGreaterThan(0);
  });

  it('returns no results for an unmatched query', () => {
    const data = getPortalData();
    const results = searchPortal(data, 'no-such-sample-topic');

    expect(results.total).toBe(0);
  });

  it('orders trending and recent articles deterministically', () => {
    const data = getPortalData();

    expect(getTrendingArticles(data, 3).map((article) => article.trendingRank)).toEqual([1, 2, 3]);
    expect(getRecentArticles(data, 2)[0]?.updatedOrder).toBeLessThanOrEqual(
      getRecentArticles(data, 2)[1]?.updatedOrder ?? Number.POSITIVE_INFINITY,
    );
  });

  it('paginates and clamps out-of-range pages', () => {
    const items = Array.from({ length: 16 }, (_, index) => index);
    const page = paginate(items, 2, 6);

    expect(page.items).toEqual([6, 7, 8, 9, 10, 11]);
    expect(page.totalPages).toBe(3);
    expect(page.hasNext).toBe(true);
    expect(page.hasPrevious).toBe(true);
    expect(paginate(items, 99, 6).page).toBe(3);
    expect(paginate(items, 0, 6).page).toBe(1);
  });

  it('parses page parameters safely', () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage('3')).toBe(3);
    expect(parsePage(['2', '9'])).toBe(2);
    expect(parsePage('-4')).toBe(1);
    expect(parsePage('abc')).toBe(1);
  });
});
