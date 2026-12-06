import { describe, expect, it } from 'vitest';

import { pluralize } from './plural';

const article = { one: 'статья', few: 'статьи', many: 'статей' };

describe('pluralize', () => {
  it('uses the singular form for 1 and 21', () => {
    expect(pluralize(1, article)).toBe('статья');
    expect(pluralize(21, article)).toBe('статья');
  });

  it('uses the few form for 2-4 and 22', () => {
    for (const count of [2, 3, 4, 22]) {
      expect(pluralize(count, article)).toBe('статьи');
    }
  });

  it('uses the many form for 0, 5-20, 11-14 and 25', () => {
    for (const count of [0, 5, 11, 12, 14, 25]) {
      expect(pluralize(count, article)).toBe('статей');
    }
  });

  it('distinguishes english singular and plural', () => {
    const wiki = { one: 'wiki', few: 'wikis', many: 'wikis' };
    expect(pluralize(1, wiki, 'en')).toBe('wiki');
    expect(pluralize(2, wiki, 'en')).toBe('wikis');
  });
});
