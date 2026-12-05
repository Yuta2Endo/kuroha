'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { t, type Locale } from '@/lib/i18n';
import { AccountNav } from './account-nav';
import { SearchForm } from './search-form';

export function MobileMenu({ locale = 'en' }: { locale?: Locale }) {
  const nav = [
    { href: '/discover', label: t(locale, 'nav.discover') },
    { href: '/wikis', label: t(locale, 'nav.wikis') },
    { href: '/community', label: t(locale, 'nav.community') },
  ];
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    panelRef.current?.querySelector<HTMLElement>('a, button, input')?.focus();

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? (locale === 'ru' ? 'Закрыть меню' : 'Close menu') : (locale === 'ru' ? 'Открыть меню' : 'Open menu')}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex size-10 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface-1 text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        {open ? (
          <X className="size-5" aria-hidden="true" />
        ) : (
          <Menu className="size-5" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <div
          ref={panelRef}
          id="mobile-menu"
          className="absolute inset-x-0 top-full z-50 border-b border-border bg-bg p-4 shadow-lg"
        >
          <nav aria-label="Mobile primary" className="space-y-1">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="block rounded-[var(--radius-control)] px-3 py-2.5 text-sm font-medium text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-2">
            <AccountNav variant="mobile" locale={locale} />
          </div>
          <div className="mt-4 border-t border-border pt-4">
            <SearchForm id="mobile-search" locale={locale} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
