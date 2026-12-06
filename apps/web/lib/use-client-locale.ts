'use client';

import { useEffect, useState } from 'react';

import { defaultLocale, isLocale, localeCookieName, type Locale } from './i18n';

export function useClientLocale(): Locale {
  const [locale, setLocale] = useState<Locale>(defaultLocale);

  useEffect(() => {
    const match = document.cookie.match(new RegExp(`(?:^|; )${localeCookieName}=([^;]*)`));
    const raw = match?.[1];
    if (!raw) {
      return;
    }

    try {
      const value = decodeURIComponent(raw);
      if (isLocale(value)) {
        setLocale(value);
      }
    } catch {
      // Ignore malformed cookie values.
    }
  }, []);

  return locale;
}
