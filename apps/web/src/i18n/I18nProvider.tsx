import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_LOCALE, detectLocale, LOCALE_STORAGE_KEY, MESSAGES, parseLocale, saveLocale, type Locale } from './config';
import { I18nContext, type I18n } from './context';
import { createTranslator } from './translate';

/**
 * Provides the locale to the app: detected at startup (saved choice, else browser language), saved when changed,
 * reflected in `<html lang>`, and kept in sync across tabs.
 */
export function I18nProvider({ children, initialLocale }: { children: ReactNode; initialLocale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(() => initialLocale ?? detectLocale());

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // Another tab changed the language.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== LOCALE_STORAGE_KEY) return;
      const next = parseLocale(event.newValue);
      if (next) setLocaleState(next);
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const value = useMemo<I18n>(() => {
    const t = createTranslator(locale, MESSAGES[locale], MESSAGES[DEFAULT_LOCALE]);
    return {
      locale,
      setLocale: (next) => {
        saveLocale(next);
        setLocaleState(next);
      },
      t,
      formatDate: (date, options) => new Intl.DateTimeFormat(locale, options).format(new Date(date)),
      formatNumber: (number, options) => new Intl.NumberFormat(locale, options).format(number),
    };
  }, [locale]);

  return <I18nContext value={value}>{children}</I18nContext>;
}
