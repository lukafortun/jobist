import { LOCALE_NAMES, LOCALES, useI18n, type Locale } from '../../i18n';

/** Picks the popup's language. It starts as the browser's. */
export function LanguageSelect() {
  const { locale, setLocale, t } = useI18n();
  return (
    <select
      className="language"
      aria-label={t('common.language')}
      value={locale}
      onChange={(e) => {
        setLocale(e.target.value as Locale);
      }}
    >
      {LOCALES.map((value) => (
        <option key={value} value={value}>
          {LOCALE_NAMES[value]}
        </option>
      ))}
    </select>
  );
}
