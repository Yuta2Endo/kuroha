'use client';

import { useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BookmarkX, Trash2 } from 'lucide-react';

import { Button, Card, CardContent, EmptyState } from '@kuroha/ui';

type Bookmark = { url: string; title: string; wiki: string; savedAt: number };
type Resume = { url: string; title: string; wiki: string; scroll: number; savedAt: number } | null;
type Snapshot = { bookmarks: Bookmark[]; resume: Resume };

const BOOKMARKS_KEY = 'kuroha-bookmarks';
const CONTINUE_KEY = 'kuroha-continue-reading';
const CHANGE_EVENT = 'kuroha-reading-change';
const EMPTY: Snapshot = { bookmarks: [], resume: null };

let cachedKey = '';
let cachedSnapshot: Snapshot = EMPTY;

function normalizeBookmark(item: unknown): Bookmark | null {
  if (typeof item === 'string') return { url: item, title: item, wiki: '', savedAt: 0 };
  if (!item || typeof item !== 'object') return null;
  const value = item as Record<string, unknown>;
  if (typeof value.url !== 'string') return null;
  return {
    url: value.url,
    title: typeof value.title === 'string' ? value.title : value.url,
    wiki: typeof value.wiki === 'string' ? value.wiki : '',
    savedAt: typeof value.savedAt === 'number' ? value.savedAt : 0,
  };
}

function parseSnapshot(): Snapshot {
  let bookmarksRaw = '';
  let resumeRaw = '';
  try {
    bookmarksRaw = window.localStorage.getItem(BOOKMARKS_KEY) ?? '';
    resumeRaw = window.localStorage.getItem(CONTINUE_KEY) ?? '';
  } catch {
    return EMPTY;
  }

  const key = `${bookmarksRaw}::${resumeRaw}`;
  if (key === cachedKey) return cachedSnapshot;

  let bookmarks: Bookmark[] = [];
  try {
    const parsed: unknown = bookmarksRaw ? JSON.parse(bookmarksRaw) : [];
    if (Array.isArray(parsed)) {
      bookmarks = parsed.map(normalizeBookmark).filter((item): item is Bookmark => item !== null);
    }
  } catch {
    // Ignore malformed bookmarks.
  }

  let resume: Resume = null;
  try {
    const entry = resumeRaw ? (JSON.parse(resumeRaw) as Record<string, unknown> | null) : null;
    if (entry && typeof entry.url === 'string') {
      resume = {
        url: entry.url,
        title: typeof entry.title === 'string' ? entry.title : entry.url,
        wiki: typeof entry.wiki === 'string' ? entry.wiki : '',
        scroll: typeof entry.scroll === 'number' ? entry.scroll : 0,
        savedAt: typeof entry.savedAt === 'number' ? entry.savedAt : 0,
      };
    }
  } catch {
    // Ignore malformed continue-reading entries.
  }

  cachedKey = key;
  cachedSnapshot = { bookmarks, resume };
  return cachedSnapshot;
}

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function persist(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable in private mode.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export type ReadingListProps = {
  locale: 'en' | 'ru';
  className?: string;
};

export function ReadingList({ locale, className }: ReadingListProps) {
  const ru = locale === 'ru';
  const getSnapshot = useCallback(() => parseSnapshot(), []);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  const dateFormat = new Intl.DateTimeFormat(ru ? 'ru-RU' : 'en-US', { dateStyle: 'medium' });

  const removeBookmark = (url: string) => {
    persist(
      BOOKMARKS_KEY,
      snapshot.bookmarks.filter((bookmark) => bookmark.url !== url),
    );
  };

  const clearAll = () => {
    persist(BOOKMARKS_KEY, []);
    persist(CONTINUE_KEY, null);
  };

  if (snapshot.bookmarks.length === 0 && !snapshot.resume) {
    return (
      <div className={className}>
        <EmptyState
          title={ru ? 'Пока ничего не сохранено' : 'Nothing saved yet'}
          description={
            ru
              ? 'Закладки и последняя открытая статья появятся здесь. Они хранятся только на этом устройстве.'
              : 'Bookmarks and the last article you opened will appear here. They are stored on this device only.'
          }
          action={
            <Link
              href="/discover"
              className="inline-flex h-11 items-center rounded-[var(--radius-control)] border border-border-strong bg-surface-1 px-4 text-sm font-medium text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {ru ? 'Найти вики' : 'Discover wikis'}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className={className}>
      {snapshot.resume ? (
        <section aria-labelledby="continue-reading">
          <div className="flex items-center justify-between gap-4">
            <h2 id="continue-reading" className="font-display text-xl font-semibold text-text">
              {ru ? 'Продолжить чтение' : 'Continue reading'}
            </h2>
          </div>
          <Card className="mt-4">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="min-w-0 space-y-1">
                <p className="truncate font-medium text-text">{snapshot.resume.title}</p>
                <p className="text-sm text-text-muted">
                  {snapshot.resume.wiki ? `${snapshot.resume.wiki} · ` : ''}
                  {snapshot.resume.savedAt
                    ? dateFormat.format(new Date(snapshot.resume.savedAt))
                    : null}
                </p>
              </div>
              <Link
                href={snapshot.resume.url}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-border-strong bg-surface-1 px-3 py-2 text-sm font-medium text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {ru ? 'Открыть' : 'Open'}
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        </section>
      ) : null}

      <section aria-labelledby="bookmarks" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="bookmarks" className="font-display text-xl font-semibold text-text">
            {ru ? 'Закладки' : 'Bookmarks'}{' '}
            <span className="tabular-nums text-text-subtle">({snapshot.bookmarks.length})</span>
          </h2>
          <Button variant="ghost" size="sm" onClick={clearAll}>
            <Trash2 className="size-4" aria-hidden="true" />
            {ru ? 'Очистить всё' : 'Clear all'}
          </Button>
        </div>

        {snapshot.bookmarks.length === 0 ? (
          <p className="mt-4 text-sm text-text-muted">
            {ru ? 'Закладок пока нет.' : 'No bookmarks yet.'}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface-1">
            {snapshot.bookmarks.map((bookmark) => (
              <li
                key={bookmark.url}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0 space-y-0.5">
                  <Link
                    href={bookmark.url}
                    className="block truncate font-medium text-text underline-offset-4 hover:text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    {bookmark.title}
                  </Link>
                  <p className="text-xs text-text-subtle">
                    {bookmark.wiki ? `${bookmark.wiki} · ` : ''}
                    {bookmark.savedAt
                      ? dateFormat.format(new Date(bookmark.savedAt))
                      : bookmark.url}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeBookmark(bookmark.url)}
                  aria-label={
                    ru ? `Убрать закладку: ${bookmark.title}` : `Remove bookmark: ${bookmark.title}`
                  }
                  className="inline-flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface-1 text-text-muted transition-colors hover:border-border-strong hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <BookmarkX className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
