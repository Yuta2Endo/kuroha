'use client';

import { useEffect, useRef } from 'react';

/**
 * Thin accent bar showing how far the reader has moved through an article.
 * Decorative: hidden from assistive technology.
 */
export function ReadingProgress({ targetId = 'article-content' }: { targetId?: string }) {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) {
      return;
    }

    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = target.getBoundingClientRect();
      const absoluteTop = window.scrollY + rect.top;
      const readable = Math.max(target.offsetHeight - window.innerHeight * 0.6, 1);
      const scrolled = window.scrollY - absoluteTop + window.innerHeight * 0.35;
      const progress = Math.min(1, Math.max(0, scrolled / readable));
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${progress})`;
      }
    };

    const onScroll = () => {
      if (!frame) {
        frame = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [targetId]);

  return (
    <div
      ref={barRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-accent"
      style={{ transform: 'scaleX(0)' }}
    />
  );
}
