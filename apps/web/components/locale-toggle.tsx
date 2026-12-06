import { t, type Locale } from '@/lib/i18n';

export function LocaleToggle({ locale }: { locale: Locale }) {
  const next = locale === 'ru' ? 'en' : 'ru';
  const label = next === 'ru' ? 'RU' : 'EN';
  return (
    <form action="/locale" method="post">
      <input type="hidden" name="locale" value={next} />
      <button
        type="submit"
        className="rounded-[var(--radius-control)] px-2.5 py-2 text-xs font-semibold tracking-wide text-text-muted transition-colors hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        aria-label={`${t(locale, 'nav.language')}: ${label}`}
        title={t(locale, 'nav.language')}
      >
        {label}
      </button>
    </form>
  );
}
