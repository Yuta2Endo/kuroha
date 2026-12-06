import type { Metadata, Viewport } from 'next';
import { Exo_2, Inter } from 'next/font/google';
import { cookies, headers } from 'next/headers';
import type { ReactNode } from 'react';

import { SkipLink, Toaster } from '@kuroha/ui';

import { StepUpGate } from '@/components/auth/step-up-gate';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { getLocale } from '@/lib/locale';

import './globals.css';

const exo = Exo_2({
  subsets: ['latin'],
  variable: '--font-exo',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://kuroha.org'),
  title: {
    default: 'KUROHA — Knowledge Without Boundaries.',
    template: '%s · KUROHA',
  },
  description:
    'KUROHA is a network of independent, community-maintained wikis for knowledge that deserves a home.',
  applicationName: 'KUROHA',
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0B0B0F' },
    { media: '(prefers-color-scheme: light)', color: '#F4F2F0' },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const cookieStore = await cookies();
  const themeCookie = cookieStore.get('kuroha-theme')?.value;
  const theme =
    themeCookie === 'light' || themeCookie === 'dark' || themeCookie === 'system'
      ? themeCookie
      : 'system';
  const resolvedTheme = theme === 'system' ? 'dark' : theme;
  const locale = await getLocale();
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html
      lang={locale}
      data-theme={resolvedTheme}
      data-scroll-behavior="smooth"
      className={`${exo.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-bg text-text antialiased">
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var m=document.cookie.match(/(?:^|; )kuroha-theme=([^;]*)/);var p=m?decodeURIComponent(m[1]):'system';if(p!=='light'&&p!=='dark'){p=window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.dataset.theme=p}catch(e){}})();`,
          }}
        />
        <SkipLink />
        <SiteHeader initialTheme={theme} locale={locale} />
        <main id="main-content" tabIndex={-1} className="min-h-[calc(100dvh-4rem)]">
          {children}
        </main>
        <SiteFooter locale={locale} />
        <StepUpGate />
        <Toaster />
      </body>
    </html>
  );
}
