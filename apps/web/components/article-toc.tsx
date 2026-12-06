'use client';

import { useEffect, useState } from 'react';

export type TocHeading = {
  id: string;
  text: string;
  level: number;
};

export function ArticleToc({ headings, label }: { headings: TocHeading[]; label: string }) {
  const [activeId, setActiveId] = useState(headings[0]?.id);

  useEffect(() => {
    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => element !== null);

    if (elements.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-15% 0px -70% 0px' },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [headings]);

  return (
    <nav
      aria-labelledby="article-toc"
      className="rounded-[var(--radius-card)] border border-border bg-surface-1 p-5 lg:sticky lg:top-24"
    >
      <h2 id="article-toc" className="font-display text-sm font-semibold text-text">
        {label}
      </h2>
      <ol className="mt-3 space-y-1 text-sm">
        {headings.map((heading) => {
          const active = heading.id === activeId;
          return (
            <li key={heading.id}>
              <a
                href={`#${heading.id}`}
                aria-current={active ? 'location' : undefined}
                className={`block border-l-2 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                  active
                    ? 'border-accent text-text'
                    : 'border-transparent text-text-muted hover:text-text'
                } ${heading.level > 2 ? 'pl-6' : 'pl-3'}`}
              >
                {heading.text}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
