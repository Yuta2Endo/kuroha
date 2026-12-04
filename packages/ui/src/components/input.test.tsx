import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Input } from './input';

describe('Input', () => {
  it('associates the label and hint with the field', () => {
    render(<Input label="Search" hint="Search public wikis" />);

    const input = screen.getByLabelText('Search');
    const hint = screen.getByText('Search public wikis');
    expect(input.getAttribute('aria-describedby')).toBe(hint.id);
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('announces an error and marks the field invalid', () => {
    render(<Input label="Email" error="Enter a valid email address" />);

    const input = screen.getByLabelText('Email');
    const error = screen.getByRole('alert');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(error.id);
    expect(error.textContent).toBe('Enter a valid email address');
  });
});
