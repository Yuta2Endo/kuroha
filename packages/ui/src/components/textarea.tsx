'use client';

import { useId, type ComponentPropsWithRef } from 'react';

import { cn } from '../lib/cn';

export type TextareaProps = ComponentPropsWithRef<'textarea'> & {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
};

export function Textarea({
  id,
  label,
  hint,
  error,
  className,
  containerClassName,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const hintId = hint ? `${textareaId}-hint` : undefined;
  const errorId = error ? `${textareaId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('space-y-2', containerClassName)}>
      <label htmlFor={textareaId} className="block text-sm font-medium text-text">
        {label}
      </label>
      <textarea
        {...props}
        id={textareaId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-32 w-full resize-y rounded-[var(--radius-control)] border bg-surface-1 px-3 py-2 text-base text-text placeholder:text-text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          error ? 'border-danger' : 'border-border',
          className,
        )}
      />
      {hint && !error ? (
        <p id={hintId} className="text-sm text-text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
