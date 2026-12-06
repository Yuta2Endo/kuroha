import Link from 'next/link';

import { brand } from '@kuroha/config';
import { EnsoMark } from '@kuroha/ui';

import { t, type Locale } from '@/lib/i18n';
import { LocaleToggle } from './locale-toggle';

export function SiteFooter({ locale = 'en' }: { locale?: Locale }) {
  const footerNav = [
    {
      title: t(locale, 'footer.product'),
      links: [
        { href: '/discover', label: t(locale, 'nav.discover') },
        { href: '/wikis', label: t(locale, 'nav.wikis') },
        { href: '/statistics', label: t(locale, 'nav.statistics') },
        { href: '/create', label: t(locale, 'nav.createWiki') },
      ],
    },
    {
      title: t(locale, 'footer.help'),
      links: [
        { href: '/help', label: t(locale, 'nav.help') },
        { href: '/feedback', label: t(locale, 'nav.feedback') },
        { href: '/about', label: t(locale, 'nav.about') },
        { href: '/community', label: t(locale, 'nav.community') },
      ],
    },
    {
      title: t(locale, 'footer.legal'),
      links: [
        { href: '/legal/privacy', label: t(locale, 'nav.privacy') },
        { href: '/legal/terms', label: t(locale, 'nav.terms') },
      ],
    },
  ];

  return (
    <footer className="border-t border-border bg-surface-1">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_2fr] lg:px-8">
        <div className="max-w-sm space-y-3">
          <div className="flex items-center gap-3">
            <EnsoMark className="size-8 shrink-0 text-accent/70" />
            <p className="font-display text-lg font-semibold tracking-[0.22em] text-text">
              {brand.name}
            </p>
          </div>
          <p className="text-sm leading-relaxed text-text-muted">{t(locale, 'footer.tagline')}</p>
          <p className="text-xs text-text-subtle">{brand.tagline}</p>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {footerNav.map((group) => (
            <div key={group.title}>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-text-subtle">
                {group.title}
              </p>
              <ul className="mt-3 space-y-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="rounded-sm text-sm text-text-muted underline-offset-4 transition-colors hover:text-text hover:underline hover:decoration-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-text-subtle sm:px-6 lg:px-8">
          <p className="tabular-nums">
            © {new Date().getFullYear()} KUROHA. {t(locale, 'footer.rights')}
          </p>
          <div className="flex items-center gap-3">
            <p>{t(locale, 'footer.note')}</p>
            <LocaleToggle locale={locale} />
          </div>
        </div>
      </div>
    </footer>
  );
}
