'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { ArrowDownToLine, Bookmark, BookmarkCheck, Maximize2, Minus, Plus } from 'lucide-react';

import { cn, toast } from '@kuroha/ui';

const BOOKMARKS_KEY = 'kuroha-bookmarks';
const CONTINUE_KEY = 'kuroha-continue-reading';
const PREFERENCES_KEY = 'kuroha-reading-preferences';
const CHANGE_EVENT = 'kuroha-reading-change';
const SCALES = [1, 1.125, 1.25] as const;

type ReadingSnapshot = {
  scaleIndex: number;
  wide: boolean;
  bookmarked: boolean;
  savedScroll: number | null;
};

const DEFAULT_SNAPSHOT: ReadingSnapshot = {
  scaleIndex: 0,
  wide: false,
  bookmarked: false,
  savedScroll: null,
};

let cachedKey = '';
let cachedSnapshot: ReadingSnapshot = DEFAULT_SNAPSHOT;

function parseSnapshot(url: string): ReadingSnapshot {
  let prefs = '';
  let bookmarks = '';
  let resume = '';
  try {
    prefs = window.localStorage.getItem(PREFERENCES_KEY) ?? '';
    bookmarks = window.localStorage.getItem(BOOKMARKS_KEY) ?? '';
    resume = window.localStorage.getItem(CONTINUE_KEY) ?? '';
  } catch {
    return DEFAULT_SNAPSHOT;
  }

  const key = [prefs, bookmarks, resume, url].join('|');
  if (key === cachedKey) return cachedSnapshot;

  let scaleIndex = 0;
  let wide = false;
  let bookmarked = false;
  let savedScroll: number | null = null;

  try {
    const parsed = prefs ? (JSON.parse(prefs) as { scale?: number; wide?: boolean }) : {};
    const index = SCALES.findIndex((value) => value === parsed.scale);
    if (index !== -1) scaleIndex = index;
    wide = parsed.wide === true;
  } catch {
    // Ignore malformed preferences.
  }

  try {
    const list: unknown = bookmarks ? JSON.parse(bookmarks) : [];
    bookmarked = Array.isArray(list) && list.includes(url);
  } catch {
    // Ignore malformed bookmarks.
  }

  try {
    const entry = resume ? (JSON.parse(resume) as { url?: string; scroll?: number }) : null;
    if (entry?.url === url && typeof entry.scroll === 'number') savedScroll = entry.scroll;
  } catch {
    // Ignore malformed continue-reading entries.
  }

  cachedKey = key;
  cachedSnapshot = { scaleIndex, wide, bookmarked, savedScroll };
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

function persist(key: string, value: unknown, notify = true) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable in private mode; reading still works.
  }
  if (notify) window.dispatchEvent(new Event(CHANGE_EVENT));
}

function readBookmarks(): string[] {
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export type ReadingToolsProps = {
  title: string;
  url: string;
  wiki: string;
  ru?: boolean;
  className?: string;
};

export function ReadingTools({ title, url, wiki, ru = false, className }: ReadingToolsProps) {
  const getSnapshot = useCallback(() => parseSnapshot(url), [url]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_SNAPSHOT);

  useEffect(() => {
    const content = document.getElementById('article-content');
    if (!content) return;
    const scale = SCALES[snapshot.scaleIndex] ?? 1;
    content.style.fontSize = `${(1.0625 * scale).toFixed(4)}rem`;
    content.style.maxWidth = snapshot.wide ? '88ch' : '';
  }, [snapshot.scaleIndex, snapshot.wide]);

  useEffect(() => {
    let frame = 0;
    const save = () => {
      persist(
        CONTINUE_KEY,
        {
          title,
          url,
          wiki,
          scroll: Math.round(window.scrollY),
          savedAt: Date.now(),
        },
        false,
      );
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        save();
      });
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') save();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onHide);
      if (frame) window.cancelAnimationFrame(frame);
      save();
    };
  }, [title, url, wiki]);

  const changeScale = (next: number) => {
    const scaleIndex = Math.min(SCALES.length - 1, Math.max(0, next));
    persist(PREFERENCES_KEY, { scale: SCALES[scaleIndex], wide: snapshot.wide });
  };

  const toggleWide = () => {
    persist(PREFERENCES_KEY, { scale: SCALES[snapshot.scaleIndex], wide: !snapshot.wide });
  };

  const toggleBookmark = () => {
    const list = readBookmarks();
    const nextBookmarked = !snapshot.bookmarked;
    persist(BOOKMARKS_KEY, nextBookmarked ? [...list, url] : list.filter((item) => item !== url));
    toast(
      nextBookmarked
        ? ru
          ? 'Добавлено в закладки'
          : 'Bookmarked'
        : ru
          ? 'Удалено из закладок'
          : 'Bookmark removed',
      { tone: 'success' },
    );
  };

  const resume = () => {
    if (snapshot.savedScroll === null) return;
    window.scrollTo({ top: snapshot.savedScroll, behavior: 'smooth' });
    persist(CONTINUE_KEY, null);
  };

  const button =
    'inline-flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface-1 text-text-muted transition-colors duration-150 hover:border-border-strong hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-40';

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      <div
        role="toolbar"
        aria-label={ru ? 'Настройки чтения' : 'Reading tools'}
        className="flex items-center gap-1.5"
      >
        <button
          type="button"
          className={button}
          onClick={() => changeScale(snapshot.scaleIndex - 1)}
          disabled={snapshot.scaleIndex === 0}
          aria-label={ru ? 'Уменьшить текст' : 'Decrease text size'}
        >
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={button}
          onClick={() => changeScale(snapshot.scaleIndex + 1)}
          disabled={snapshot.scaleIndex === SCALES.length - 1}
          aria-label={ru ? 'Увеличить текст' : 'Increase text size'}
        >
          <Plus className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={cn(button, snapshot.wide && 'border-border-strong text-text')}
          onClick={toggleWide}
          aria-pressed={snapshot.wide}
          aria-label={ru ? 'Широкая колонка' : 'Wide column'}
        >
          <Maximize2 className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={cn(button, snapshot.bookmarked && 'border-accent/50 text-accent-text')}
          onClick={toggleBookmark}
          aria-pressed={snapshot.bookmarked}
          aria-label={
            snapshot.bookmarked
              ? ru
                ? 'Убрать закладку'
                : 'Remove bookmark'
              : ru
                ? 'В закладки'
                : 'Bookmark'
          }
        >
          {snapshot.bookmarked ? (
            <BookmarkCheck className="size-4" aria-hidden="true" />
          ) : (
            <Bookmark className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {snapshot.savedScroll !== null && snapshot.savedScroll > 200 ? (
        <button
          type="button"
          onClick={resume}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-1 px-3 py-1.5 text-xs text-text-muted transition-colors hover:border-border-strong hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <ArrowDownToLine className="size-3.5" aria-hidden="true" />
          {ru ? 'Продолжить с места' : 'Continue where you left off'}
        </button>
      ) : null}
    </div>
  );
}
