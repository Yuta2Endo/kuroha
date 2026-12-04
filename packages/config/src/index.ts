export const brand = {
  name: 'KUROHA',
  tagline: 'Knowledge Without Boundaries.',
  domain: 'kuroha.org',
  description:
    'A network of independent, community-maintained wikis for knowledge that deserves a home.',
} as const;

export const primaryNav = [
  { href: '/discover', label: 'Discover' },
  { href: '/wikis', label: 'Wikis' },
  { href: '/community', label: 'Community' },
] as const;

export const footerNav = [
  {
    title: 'Product',
    links: [
      { href: '/discover', label: 'Discover' },
      { href: '/wikis', label: 'Wikis' },
      { href: '/create', label: 'Create a Wiki' },
    ],
  },
  {
    title: 'Help',
    links: [
      { href: '/help', label: 'Help center' },
      { href: '/feedback', label: 'Beta feedback' },
      { href: '/about', label: 'About KUROHA' },
      { href: '/community', label: 'Community' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/legal/privacy', label: 'Privacy' },
      { href: '/legal/terms', label: 'Terms' },
    ],
  },
] as const;
