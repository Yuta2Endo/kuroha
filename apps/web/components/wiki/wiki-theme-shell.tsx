import type { CSSProperties, ReactNode } from 'react';

import { WIKI_THEME_ACCENTS, type WikiTheme } from '@kuroha/contracts';

import { cn } from '@kuroha/ui';

export function WikiThemeShell({
  theme,
  children,
  className,
}: {
  theme: WikiTheme;
  children: ReactNode;
  className?: string;
}) {
  const accent = WIKI_THEME_ACCENTS[theme.accent];
  const accentColor = theme.colorMode === 'light' ? accent.light : accent.dark;
  const style = {
    '--wiki-accent': accentColor,
    '--wiki-accent-soft': `color-mix(in srgb, ${accentColor} 16%, transparent)`,
    '--wiki-accent-contrast': '#ffffff',
  } as CSSProperties;

  return (
    <div
      className={cn('min-h-[60vh] bg-bg text-text', className)}
      data-wiki-accent={theme.accent}
      data-wiki-layout={theme.layout}
      data-wiki-typography={theme.typography}
      data-theme={theme.colorMode === 'system' ? undefined : theme.colorMode}
      style={style}
    >
      {children}
    </div>
  );
}
