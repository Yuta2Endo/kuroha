'use client';

import { useEffect, useState } from 'react';

import { cn } from '../lib/cn';

const TOAST_EVENT = 'kuroha-toast';
const TOAST_DURATION = 3200;

export type ToastTone = 'default' | 'success' | 'danger';

type ToastMessage = { id: number; message: string; tone: ToastTone };

export function toast(message: string, options: { tone?: ToastTone } = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<Omit<ToastMessage, 'id'>>(TOAST_EVENT, {
      detail: { message, tone: options.tone ?? 'default' },
    }),
  );
}

export function Toaster() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    let nextId = 0;
    const timers = new Set<number>();
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<Omit<ToastMessage, 'id'>>).detail;
      if (!detail?.message) return;
      const id = nextId++;
      setToasts((current) => [...current, { id, ...detail }]);
      const timer = window.setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== id));
        timers.delete(timer);
      }, TOAST_DURATION);
      timers.add(timer);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, []);

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:items-end"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          className={cn(
            'toast-item pointer-events-auto rounded-[var(--radius-control)] border bg-surface-1 px-4 py-3 text-sm text-text shadow-lg',
            item.tone === 'success' && 'border-success/40',
            item.tone === 'danger' && 'border-danger/40',
            item.tone === 'default' && 'border-border-strong',
          )}
        >
          {item.message}
        </div>
      ))}
    </div>
  );
}
