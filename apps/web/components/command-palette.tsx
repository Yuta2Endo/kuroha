'use client';

import { CornerDownLeft, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { cn } from '@kuroha/ui';

import type { Locale } from '@/lib/i18n';

export type CommandItem = {
  id: string;
  label: string;
  meta?: string;
  href: string;
  group: string;
};

const copy = {
  en: {
    trigger: 'Search KUROHA',
    placeholder: 'Search wikis, pages, categories…',
    empty: 'No results for',
    hint: 'Type to search across the portal',
    navigate: 'navigate',
    open: 'open',
    close: 'close',
    groups: { Pages: 'Pages', Wikis: 'Wikis', Categories: 'Categories', Articles: 'Articles' },
  },
  ru: {
    trigger: 'Поиск по KUROHA',
    placeholder: 'Вики, страницы, категории…',
    empty: 'Ничего не найдено по запросу',
    hint: 'Начните вводить запрос по порталу',
    navigate: 'навигация',
    open: 'открыть',
    close: 'закрыть',
    groups: { Pages: 'Разделы', Wikis: 'Вики', Categories: 'Категории', Articles: 'Статьи' },
  },
} as const;

export function CommandPalette({
  items,
  locale = 'en',
  className,
}: {
  items: CommandItem[];
  locale?: Locale;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const listId = useId();
  const t = copy[locale];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return items.slice(0, 12);
    }
    return items
      .filter((item) => `${item.label} ${item.meta ?? ''} ${item.group}`.toLowerCase().includes(q))
      .slice(0, 12);
  }, [items, query]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        if (!triggerRef.current || triggerRef.current.offsetParent === null) {
          return;
        }
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 0);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    document.getElementById(`${listId}-option-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId, open]);

  function close() {
    setOpen(false);
    setQuery('');
  }

  function go(item: CommandItem) {
    close();
    router.push(item.href);
  }

  function onDialogKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      triggerRef.current?.focus();
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, filtered.length - 1));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
      return;
    }

    if (event.key === 'Home') {
      event.preventDefault();
      setActive(0);
      return;
    }

    if (event.key === 'End') {
      event.preventDefault();
      setActive(Math.max(filtered.length - 1, 0));
      return;
    }

    if (event.key === 'Enter' && filtered[active]) {
      event.preventDefault();
      go(filtered[active]);
      return;
    }

    if (event.key === 'Tab') {
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable || focusable.length === 0) {
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'group inline-flex h-10 w-full items-center gap-2 rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-left text-sm text-text-subtle transition-colors hover:border-border-strong hover:text-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          className,
        )}
      >
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{t.trigger}</span>
        <kbd className="hidden shrink-0 items-center gap-0.5 rounded border border-border bg-surface-2 px-1.5 py-0.5 font-sans text-[0.625rem] font-medium text-text-subtle sm:inline-flex">
          <span aria-hidden="true">⌘</span>K
        </kbd>
      </button>

      {open ? (
        <div className="palette-overlay fixed inset-0 z-50 overflow-y-auto bg-bg/70 px-4 pt-[12vh] backdrop-blur-sm max-sm:flex max-sm:items-end max-sm:px-0 max-sm:pt-0">
          <button
            type="button"
            aria-label={t.close}
            tabIndex={-1}
            onClick={close}
            className="absolute inset-0 cursor-default"
          />
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={t.trigger}
            className="palette-panel relative mx-auto w-full max-w-xl overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface-1 shadow-2xl max-sm:max-w-none max-sm:rounded-b-none"
          >
            <div className="flex items-center gap-3 border-b border-border px-4">
              <Search className="size-5 shrink-0 text-text-subtle" aria-hidden="true" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                onKeyDown={onDialogKeyDown}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={filtered[active] ? `${listId}-option-${active}` : undefined}
                placeholder={t.placeholder}
                className="h-14 w-full min-w-0 bg-transparent text-base text-text placeholder:text-text-subtle focus:outline-none"
              />
              <kbd className="shrink-0 rounded border border-border bg-surface-2 px-1.5 py-0.5 text-[0.625rem] font-medium text-text-subtle">
                Esc
              </kbd>
            </div>

            <ul
              id={listId}
              role="listbox"
              aria-label={t.trigger}
              className="max-h-[min(24rem,50vh)] overflow-y-auto p-2"
            >
              {filtered.length > 0 ? (
                filtered.map((item, index) => {
                  const showGroup = index === 0 || filtered[index - 1]?.group !== item.group;
                  const selected = index === active;
                  return (
                    <li key={item.id} role="presentation">
                      {showGroup ? (
                        <p className="px-3 pb-1 pt-3 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-text-subtle first:pt-1">
                          {t.groups[item.group as keyof typeof t.groups] ?? item.group}
                        </p>
                      ) : null}
                      <button
                        id={`${listId}-option-${index}`}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        tabIndex={-1}
                        onMouseMove={() => setActive(index)}
                        onClick={() => go(item)}
                        className={cn(
                          'flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-left text-sm',
                          selected ? 'bg-surface-2 text-text' : 'text-text-muted',
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {item.meta ? (
                          <span className="shrink-0 text-xs text-text-subtle">{item.meta}</span>
                        ) : null}
                        {selected ? (
                          <CornerDownLeft
                            className="size-4 shrink-0 text-accent-text"
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>
                    </li>
                  );
                })
              ) : (
                <li className="px-3 py-10 text-center text-sm text-text-muted">
                  {t.empty} “{query}”
                </li>
              )}
            </ul>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2.5 text-[0.6875rem] text-text-subtle">
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-border px-1">↑</kbd>
                <kbd className="rounded border border-border px-1">↓</kbd>
                {t.navigate}
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-border px-1">↵</kbd>
                {t.open}
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-border px-1">esc</kbd>
                {t.close}
              </span>
              <span className="ml-auto hidden sm:inline">{t.hint}</span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
