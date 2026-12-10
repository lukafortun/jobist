import { LOCALE_NAMES, LOCALES, useI18n } from './i18n';
import { Listbox } from './Listbox';
import './language-select.css';

/** Picks the interface language; the choice is saved and applied to every open tab. Each language is in its own. */
export function LanguageSelect({ align = 'end' }: { align?: 'start' | 'end' }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <Listbox
      value={locale}
      options={LOCALES}
      onChange={setLocale}
      label={t('common.language')}
      renderValue={(code) => <span lang={code}>{LOCALE_NAMES[code]}</span>}
      renderOption={(code) => LOCALE_NAMES[code]}
      optionLang={(code) => code}
      align={align}
      triggerClassName="language-select-trigger"
    />
  );
}
