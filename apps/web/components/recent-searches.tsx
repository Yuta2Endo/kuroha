'use client';

import { History, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useSyncExternalStore } from 'react';

import type { Locale } from '@/lib/i18n';

const STORAGE_KEY = 'kuroha-recent-searches';
const CHANGE_EVENT = 'kuroha-recent-searches-change';
const MAX_ITEMS = 6;
const EMPTY: string[] = [];

let cachedRaw: string | null = null;
let cachedItems: string[] = EMPTY;

function parse(raw: string | null): string[] {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return EMPTY;
    return value.filter((item): item is string => typeof item === 'string').slice(0, MAX_ITEMS);
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): string[] {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedItems = parse(raw);
  }
  return cachedItems;
}

function getServerSnapshot(): string[] {
  return EMPTY;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function remember(query: string): void {
  const trimmed = query.trim();
  if (!trimmed) return;
  const next = [
    trimmed,
    ...parse(window.localStorage.getItem(STORAGE_KEY)).filter(
      (item) => item.toLowerCase() !== trimmed.toLowerCase(),
    ),
  ].slice(0, MAX_ITEMS);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function RecentSearches({ query, locale }: { query: string; locale: Locale }) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const ru = locale === 'ru';

  useEffect(() => {
    remember(query);
  }, [query]);

  if (items.length === 0) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1.5 text-xs font-medium text-text-subtle">
        <History className="size-3.5" aria-hidden="true" />
        {ru ? 'Недавние запросы' : 'Recent searches'}
      </span>
      {items.map((item) => (
        <Link
          key={item}
          href={`/search?q=${encodeURIComponent(item)}`}
          className="rounded-full border border-border bg-surface-1 px-3 py-1 text-xs text-text-muted transition-colors hover:border-border-strong hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {item}
        </Link>
      ))}
      <button
        type="button"
        onClick={() => {
          window.localStorage.removeItem(STORAGE_KEY);
          window.dispatchEvent(new Event(CHANGE_EVENT));
        }}
        className="flex items-center gap-1 rounded-full px-2 py-1 text-xs text-text-subtle transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        aria-label={ru ? 'Очистить историю поиска' : 'Clear search history'}
      >
        <X className="size-3.5" aria-hidden="true" />
        {ru ? 'Очистить' : 'Clear'}
      </button>
    </div>
  );
}
