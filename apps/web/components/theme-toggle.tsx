'use client';

import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';

export type Theme = 'dark' | 'light';

export type ThemeToggleProps = {
  initialTheme?: Theme;
};

export function ThemeToggle({ initialTheme = 'dark' }: ThemeToggleProps) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  function toggleTheme() {
    const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    document.cookie = `kuroha-theme=${nextTheme}; path=/; max-age=31536000; samesite=lax`;
  }

  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${nextTheme} theme`}
      title={`Switch to ${nextTheme} theme`}
      className="inline-flex size-10 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface-1 text-text-muted transition-colors hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      {theme === 'dark' ? (
        <Sun className="size-5" aria-hidden="true" />
      ) : (
        <Moon className="size-5" aria-hidden="true" />
      )}
    </button>
  );
}
