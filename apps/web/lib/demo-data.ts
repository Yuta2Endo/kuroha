export type DemoWiki = {
  slug: string;
  name: string;
  description: string;
  category: string;
  language: string;
  articles: number;
  updatedAt: string;
};

export type DemoArticle = {
  id: string;
  title: string;
  wiki: string;
  category: string;
  updatedAt: string;
};

export type DemoCategory = {
  slug: string;
  name: string;
  count: number;
};

export type DemoHighlight = {
  title: string;
  description: string;
  meta: string;
};

export const demoFeaturedWikis: DemoWiki[] = [
  {
    slug: 'anime-archive',
    name: 'Anime Archive',
    description:
      'A community-maintained reference for animation history, production notes, and regional releases.',
    category: 'Animation',
    language: 'EN',
    articles: 128,
    updatedAt: '2 hours ago',
  },
  {
    slug: 'indie-game-atlas',
    name: 'Indie Game Atlas',
    description:
      'Design notes, interviews, and preservation records for independent games and their makers.',
    category: 'Games',
    language: 'EN',
    articles: 86,
    updatedAt: 'Yesterday',
  },
  {
    slug: 'local-history',
    name: 'Local History Project',
    description:
      'Neighbourhood archives, oral histories, and primary sources gathered by local researchers.',
    category: 'History',
    language: 'EN',
    articles: 214,
    updatedAt: '3 days ago',
  },
  {
    slug: 'open-source-cookbook',
    name: 'Open Source Cookbook',
    description:
      'Tested recipes, technique notes, and ingredient references from a community of home cooks.',
    category: 'Food',
    language: 'EN',
    articles: 61,
    updatedAt: '5 days ago',
  },
];

export const demoCategories: DemoCategory[] = [
  { slug: 'animation', name: 'Animation', count: 42 },
  { slug: 'games', name: 'Games', count: 37 },
  { slug: 'history', name: 'History', count: 29 },
  { slug: 'food', name: 'Food', count: 24 },
  { slug: 'science', name: 'Science', count: 18 },
  { slug: 'music', name: 'Music', count: 15 },
];

export const demoTrendingArticles: DemoArticle[] = [
  {
    id: 'trending-1',
    title: 'The cel animation workflow behind a cult classic',
    wiki: 'Anime Archive',
    category: 'Animation',
    updatedAt: '2 hours ago',
  },
  {
    id: 'trending-2',
    title: 'A field guide to small-team game preservation',
    wiki: 'Indie Game Atlas',
    category: 'Games',
    updatedAt: '6 hours ago',
  },
  {
    id: 'trending-3',
    title: 'Mapping a disappeared street through oral histories',
    wiki: 'Local History Project',
    category: 'History',
    updatedAt: 'Yesterday',
  },
  {
    id: 'trending-4',
    title: 'Why resting dough changes more than texture',
    wiki: 'Open Source Cookbook',
    category: 'Food',
    updatedAt: '2 days ago',
  },
];

export const demoRecentArticles: DemoArticle[] = [
  {
    id: 'recent-1',
    title: 'Studio archives: a checklist for first-time researchers',
    wiki: 'Anime Archive',
    category: 'Animation',
    updatedAt: '18 minutes ago',
  },
  {
    id: 'recent-2',
    title: 'Interview notes: building a two-person art pipeline',
    wiki: 'Indie Game Atlas',
    category: 'Games',
    updatedAt: '1 hour ago',
  },
  {
    id: 'recent-3',
    title: 'Cataloguing photographs without losing context',
    wiki: 'Local History Project',
    category: 'History',
    updatedAt: '4 hours ago',
  },
  {
    id: 'recent-4',
    title: 'A practical guide to seasonal ingredient substitutions',
    wiki: 'Open Source Cookbook',
    category: 'Food',
    updatedAt: '8 hours ago',
  },
];

export const demoCommunityHighlights: DemoHighlight[] = [
  {
    title: 'Wiki governance office hours',
    description:
      'A sample community session about moderation roles, editorial review, and healthy contributor pathways.',
    meta: 'Sample event',
  },
  {
    title: 'Citation sprint',
    description:
      'A sample collaborative effort to improve sources and attribution across public articles.',
    meta: 'Sample project',
  },
  {
    title: 'Newcomer welcome thread',
    description:
      'A sample introduction space for people interested in starting or joining an independent wiki.',
    meta: 'Sample discussion',
  },
];
