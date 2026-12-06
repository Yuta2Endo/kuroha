'use client';

import { Copy } from 'lucide-react';

import { toast } from '@kuroha/ui';

export type CiteButtonProps = {
  citation: string;
  label: string;
  copiedLabel: string;
  failedLabel: string;
};

export function CiteButton({ citation, label, copiedLabel, failedLabel }: CiteButtonProps) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(citation);
      toast(copiedLabel, { tone: 'success' });
    } catch {
      toast(failedLabel, { tone: 'danger' });
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-1 px-3 py-1.5 text-xs text-text-muted transition-colors hover:border-border-strong hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <Copy className="size-3.5" aria-hidden="true" />
      {label}
    </button>
  );
}
