import type { Metadata } from 'next';

import { brand } from '@kuroha/config';

export const siteUrl = 'https://kuroha.org';

export type PageMetadataInput = {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
};

export function createPageMetadata({
  title,
  description,
  path,
  noIndex = true,
}: PageMetadataInput): Metadata {
  const url = new URL(path, siteUrl).toString();

  return {
    title,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: 'website',
      locale: 'en_US',
      url,
      siteName: brand.name,
      title: `${title} · ${brand.name}`,
      description,
    },
    twitter: {
      card: 'summary',
      title: `${title} · ${brand.name}`,
      description,
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
        }
      : undefined,
  };
}

export const portalRoutes = [
  '/',
  '/discover',
  '/wikis',
  '/categories',
  '/community',
  '/create',
  '/about',
  '/help',
  '/legal/privacy',
  '/legal/terms',
  '/login',
  '/register',
  '/forgot-password',
] as const;
