export type PluralForms = {
  one: string;
  few: string;
  many: string;
};

/**
 * Picks the correct noun form for a count.
 * Russian needs three forms (1 статья, 2 статьи, 5 статей);
 * English only distinguishes singular and plural.
 */
export function pluralize(count: number, forms: PluralForms, locale: 'ru' | 'en' = 'ru'): string {
  if (locale === 'en') return count === 1 ? forms.one : forms.many;
  const rule = new Intl.PluralRules('ru-RU').select(count);
  if (rule === 'one') return forms.one;
  if (rule === 'few') return forms.few;
  return forms.many;
}
