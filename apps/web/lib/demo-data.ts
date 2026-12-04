export type DemoWiki = {
  slug: string;
  name: string;
  description: string;
  categorySlug: string;
  categoryName: string;
  language: string;
  updatedAt: string;
  featured?: boolean;
};

export type DemoArticle = {
  slug: string;
  title: string;
  summary: string;
  wikiSlug: string;
  wikiName: string;
  categorySlug: string;
  categoryName: string;
  updatedAt: string;
  updatedOrder: number;
  trendingRank?: number;
};

export type DemoCategory = {
  slug: string;
  name: string;
  description: string;
};

export type DemoHighlight = {
  id: string;
  title: string;
  description: string;
  meta: string;
  href: string;
};

export const demoWikis: DemoWiki[] = [
  {
    slug: 'anime-archive',
    name: 'Anime Archive',
    description:
      'A community-maintained reference for animation history, production notes, and regional releases.',
    categorySlug: 'animation',
    categoryName: 'Animation',
    language: 'EN',
    updatedAt: '2 hours ago',
    featured: true,
  },
  {
    slug: 'indie-game-atlas',
    name: 'Indie Game Atlas',
    description:
      'Design notes, interviews, and preservation records for independent games and their makers.',
    categorySlug: 'games',
    categoryName: 'Games',
    language: 'EN',
    updatedAt: 'Yesterday',
    featured: true,
  },
  {
    slug: 'local-history',
    name: 'Local History Project',
    description:
      'Neighbourhood archives, oral histories, and primary sources gathered by local researchers.',
    categorySlug: 'history',
    categoryName: 'History',
    language: 'EN',
    updatedAt: '3 days ago',
    featured: true,
  },
  {
    slug: 'open-source-cookbook',
    name: 'Open Source Cookbook',
    description:
      'Tested recipes, technique notes, and ingredient references from a community of home cooks.',
    categorySlug: 'food',
    categoryName: 'Food',
    language: 'EN',
    updatedAt: '5 days ago',
    featured: true,
  },
  {
    slug: 'night-sky-notes',
    name: 'Night Sky Notes',
    description:
      'Practical observing logs, equipment notes, and plain-language explanations for amateur astronomers.',
    categorySlug: 'science',
    categoryName: 'Science',
    language: 'EN',
    updatedAt: '6 days ago',
  },
  {
    slug: 'field-recordings',
    name: 'Field Recordings',
    description:
      'An annotated archive of environmental sound, recording methods, and ethical field practice.',
    categorySlug: 'music',
    categoryName: 'Music',
    language: 'EN',
    updatedAt: '1 week ago',
  },
  {
    slug: 'type-and-letter',
    name: 'Type & Letter',
    description:
      'A working reference for typefaces, lettering systems, and the history of printed communication.',
    categorySlug: 'design',
    categoryName: 'Design',
    language: 'EN',
    updatedAt: '1 week ago',
  },
  {
    slug: 'urban-forest',
    name: 'Urban Forest',
    description:
      'Species guides, canopy surveys, and care notes for trees growing in dense neighbourhoods.',
    categorySlug: 'science',
    categoryName: 'Science',
    language: 'EN',
    updatedAt: '2 weeks ago',
  },
];

export const demoCategories: DemoCategory[] = [
  {
    slug: 'animation',
    name: 'Animation',
    description: 'Production history, technique, and the people behind moving images.',
  },
  {
    slug: 'games',
    name: 'Games',
    description: 'Design, preservation, and the culture of interactive play.',
  },
  {
    slug: 'history',
    name: 'History',
    description: 'Local archives, oral histories, and careful work with primary sources.',
  },
  {
    slug: 'food',
    name: 'Food',
    description: 'Recipes, ingredients, and the practical knowledge of cooking.',
  },
  {
    slug: 'science',
    name: 'Science',
    description: 'Observation, field notes, and accessible explanations of the natural world.',
  },
  {
    slug: 'music',
    name: 'Music',
    description: 'Sound, recording practice, and the communities that keep music alive.',
  },
  {
    slug: 'design',
    name: 'Design',
    description: 'Type, systems, and the visual language of everyday objects.',
  },
];

export const demoArticles: DemoArticle[] = [
  {
    slug: 'cel-animation-workflow',
    title: 'The cel animation workflow behind a cult classic',
    summary:
      'A production-line walkthrough covering key animation, in-betweening, painting, and photography.',
    wikiSlug: 'anime-archive',
    wikiName: 'Anime Archive',
    categorySlug: 'animation',
    categoryName: 'Animation',
    updatedAt: '2 hours ago',
    updatedOrder: 1,
    trendingRank: 1,
  },
  {
    slug: 'studio-archives-checklist',
    title: 'Studio archives: a checklist for first-time researchers',
    summary:
      'What to ask before visiting a studio collection, from finding aids to rights and reproduction.',
    wikiSlug: 'anime-archive',
    wikiName: 'Anime Archive',
    categorySlug: 'animation',
    categoryName: 'Animation',
    updatedAt: '18 minutes ago',
    updatedOrder: 2,
  },
  {
    slug: 'small-team-game-preservation',
    title: 'A field guide to small-team game preservation',
    summary:
      'Practical steps for capturing builds, design documents, and the context around a released game.',
    wikiSlug: 'indie-game-atlas',
    wikiName: 'Indie Game Atlas',
    categorySlug: 'games',
    categoryName: 'Games',
    updatedAt: '6 hours ago',
    updatedOrder: 3,
    trendingRank: 2,
  },
  {
    slug: 'two-person-art-pipeline',
    title: 'Interview notes: building a two-person art pipeline',
    summary:
      'How a small team split concept, production, and review work without losing a shared visual language.',
    wikiSlug: 'indie-game-atlas',
    wikiName: 'Indie Game Atlas',
    categorySlug: 'games',
    categoryName: 'Games',
    updatedAt: '1 hour ago',
    updatedOrder: 4,
  },
  {
    slug: 'disappeared-street-oral-histories',
    title: 'Mapping a disappeared street through oral histories',
    summary:
      'Combining recorded memories with insurance maps to reconstruct a neighbourhood that no longer exists.',
    wikiSlug: 'local-history',
    wikiName: 'Local History Project',
    categorySlug: 'history',
    categoryName: 'History',
    updatedAt: 'Yesterday',
    updatedOrder: 5,
    trendingRank: 3,
  },
  {
    slug: 'cataloguing-photographs',
    title: 'Cataloguing photographs without losing context',
    summary:
      'A lightweight metadata workflow for family collections, local archives, and community digitisation days.',
    wikiSlug: 'local-history',
    wikiName: 'Local History Project',
    categorySlug: 'history',
    categoryName: 'History',
    updatedAt: '4 hours ago',
    updatedOrder: 6,
  },
  {
    slug: 'resting-dough',
    title: 'Why resting dough changes more than texture',
    summary:
      'A plain-language look at hydration, gluten development, and the trade-offs behind a longer rest.',
    wikiSlug: 'open-source-cookbook',
    wikiName: 'Open Source Cookbook',
    categorySlug: 'food',
    categoryName: 'Food',
    updatedAt: '2 days ago',
    updatedOrder: 7,
    trendingRank: 4,
  },
  {
    slug: 'seasonal-ingredient-substitutions',
    title: 'A practical guide to seasonal ingredient substitutions',
    summary: 'How to swap produce and pantry staples without losing the structure of a recipe.',
    wikiSlug: 'open-source-cookbook',
    wikiName: 'Open Source Cookbook',
    categorySlug: 'food',
    categoryName: 'Food',
    updatedAt: '8 hours ago',
    updatedOrder: 8,
  },
  {
    slug: 'backyard-night-sky-log',
    title: 'Keeping a backyard night-sky log',
    summary:
      'A simple observing template for recording conditions, targets, and what you actually saw.',
    wikiSlug: 'night-sky-notes',
    wikiName: 'Night Sky Notes',
    categorySlug: 'science',
    categoryName: 'Science',
    updatedAt: '12 hours ago',
    updatedOrder: 9,
    trendingRank: 5,
  },
  {
    slug: 'choosing-a-first-telescope',
    title: 'Choosing a first telescope without overbuying',
    summary:
      'A needs-first guide to aperture, mounts, portability, and the accessories that actually matter.',
    wikiSlug: 'night-sky-notes',
    wikiName: 'Night Sky Notes',
    categorySlug: 'science',
    categoryName: 'Science',
    updatedAt: '2 days ago',
    updatedOrder: 10,
  },
  {
    slug: 'field-recording-ethics',
    title: 'Field recording ethics in shared public space',
    summary:
      'Consent, context, and practical boundaries for recording birds, streets, and other people.',
    wikiSlug: 'field-recordings',
    wikiName: 'Field Recordings',
    categorySlug: 'music',
    categoryName: 'Music',
    updatedAt: '3 days ago',
    updatedOrder: 11,
    trendingRank: 6,
  },
  {
    slug: 'cassette-label-archives',
    title: 'What cassette labels can tell us about local scenes',
    summary:
      'Reading catalog numbers, artwork, and distribution notes as evidence of a music community.',
    wikiSlug: 'field-recordings',
    wikiName: 'Field Recordings',
    categorySlug: 'music',
    categoryName: 'Music',
    updatedAt: '5 days ago',
    updatedOrder: 12,
  },
  {
    slug: 'type-specimen-cataloguing',
    title: 'Cataloguing a type specimen collection',
    summary: 'A field-tested approach to recording typefaces, printers, dates, and condition.',
    wikiSlug: 'type-and-letter',
    wikiName: 'Type & Letter',
    categorySlug: 'design',
    categoryName: 'Design',
    updatedAt: '4 days ago',
    updatedOrder: 13,
  },
  {
    slug: 'grid-systems-reading-list',
    title: 'A reading list for grid systems in print',
    summary:
      'Starting points for understanding modular grids, page architecture, and editorial rhythm.',
    wikiSlug: 'type-and-letter',
    wikiName: 'Type & Letter',
    categorySlug: 'design',
    categoryName: 'Design',
    updatedAt: '6 days ago',
    updatedOrder: 14,
  },
  {
    slug: 'urban-canopy-survey',
    title: 'Running a street-tree canopy survey',
    summary:
      'A repeatable method for measuring shade, species mix, and maintenance needs block by block.',
    wikiSlug: 'urban-forest',
    wikiName: 'Urban Forest',
    categorySlug: 'science',
    categoryName: 'Science',
    updatedAt: '1 week ago',
    updatedOrder: 15,
  },
  {
    slug: 'tree-pit-care',
    title: 'Tree pit care through a dry summer',
    summary: 'Watering, mulch, and soil advice for young street trees in compact urban sites.',
    wikiSlug: 'urban-forest',
    wikiName: 'Urban Forest',
    categorySlug: 'science',
    categoryName: 'Science',
    updatedAt: '2 weeks ago',
    updatedOrder: 16,
  },
];

export const demoCommunityHighlights: DemoHighlight[] = [
  {
    id: 'governance',
    title: 'Wiki governance office hours',
    description:
      'A sample community session about moderation roles, editorial review, and healthy contributor pathways.',
    meta: 'Sample event',
    href: '/community#governance',
  },
  {
    id: 'citation-sprint',
    title: 'Citation sprint',
    description:
      'A sample collaborative effort to improve sources and attribution across public articles.',
    meta: 'Sample project',
    href: '/community#citation-sprint',
  },
  {
    id: 'newcomers',
    title: 'Newcomer welcome thread',
    description:
      'A sample introduction space for people interested in starting or joining an independent wiki.',
    meta: 'Sample discussion',
    href: '/community#newcomers',
  },
];
