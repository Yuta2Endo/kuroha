'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

import { t, type Locale } from '@/lib/i18n';

export type Theme = 'light' | 'dark' | 'system';

const ORDER: readonly Theme[] = ['light', 'dark', 'system'];
const LABEL_KEY = {
  light: 'theme.light',
  dark: 'theme.dark',
  system: 'theme.system',
} as const;
const ICONS = { light: Sun, dark: Moon, system: Monitor } as const;

function resolveTheme(preference: Theme): 'light' | 'dark' {
  if (preference !== 'system') return preference;
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function applyTheme(preference: Theme) {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion) {
    root.classList.add('theme-transition');
    window.setTimeout(() => root.classList.remove('theme-transition'), 260);
  }
  root.dataset.theme = resolveTheme(preference);
  document.cookie = `kuroha-theme=${preference}; path=/; max-age=31536000; samesite=lax`;
}

export function ThemeToggle({
  initialTheme = 'system',
  locale = 'en',
}: {
  initialTheme?: Theme;
  locale?: Locale;
}) {
  const [preference, setPreference] = useState<Theme>(initialTheme);

  useEffect(() => {
    if (preference !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const sync = () => {
      document.documentElement.dataset.theme = resolveTheme('system');
    };
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [preference]);

  const next = ORDER[(ORDER.indexOf(preference) + 1) % ORDER.length] ?? 'system';
  const Icon = ICONS[preference];
  const label = t(locale, LABEL_KEY[preference]);

  return (
    <button
      type="button"
      onClick={() => {
        setPreference(next);
        applyTheme(next);
      }}
      aria-label={`${t(locale, 'theme.label')}: ${label}`}
      title={`${label} → ${t(locale, LABEL_KEY[next])}`}
      className="inline-flex size-10 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface-1 text-text-muted transition-colors hover:border-border-strong hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );
}
