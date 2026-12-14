import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createLocaleStore } from './locale';
import { createTranslator } from './translate';
import type { MessageParams, MessageTree } from './types';

/** What `useI18n()` gives, for an app with the locales `L` and the message keys `K`. */
export interface I18nValue<L extends string, K extends string> {
  locale: L;
  setLocale: (locale: L) => void;
  t: (key: K, params?: MessageParams) => string;
  formatDate: (date: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
}

export interface I18nConfig<L extends string> {
  /** The messages of each locale. Those a locale lacks show in the default one. */
  messages: Record<L, unknown>;
  defaultLocale: L;
  /** The messages of the default locale, which has them all. */
  defaultMessages: MessageTree;
  /** localStorage key of the user's choice. */
  storageKey: string;
  /** Called when a message exists in no locale: its key shows instead. */
  onMissing?: (key: string) => void;
}

/** The provider and the hook of an app, typed with its locales and its message keys. */
export const createI18n = <L extends string, K extends string>(config: I18nConfig<L>) => {
  const { messages, defaultLocale, defaultMessages, storageKey, onMissing } = config;
  const store = createLocaleStore(Object.keys(messages) as L[], defaultLocale, storageKey);
  const Context = createContext<I18nValue<L, K> | null>(null);

  /**
   * Provides the locale to the app: detected at startup (saved choice, else browser language), saved when changed,
   * reflected in `<html lang>`, and kept in sync across tabs.
   */
  function I18nProvider({ children, initialLocale }: { children: ReactNode; initialLocale?: L }) {
    const [locale, setLocaleState] = useState<L>(() => initialLocale ?? store.detect());

    useEffect(() => {
      document.documentElement.lang = locale;
    }, [locale]);

    // Another tab changed the language.
    useEffect(() => {
      const onStorage = (event: StorageEvent) => {
        if (event.key !== storageKey) return;
        const next = store.parse(event.newValue);
        if (next) setLocaleState(next);
      };
      window.addEventListener('storage', onStorage);
      return () => {
        window.removeEventListener('storage', onStorage);
      };
    }, []);

    const value = useMemo<I18nValue<L, K>>(
      () => ({
        locale,
        setLocale: (next) => {
          store.save(next);
          setLocaleState(next);
        },
        t: createTranslator(locale, messages[locale], defaultMessages, onMissing),
        formatDate: (date, options) => new Intl.DateTimeFormat(locale, options).format(new Date(date)),
        formatNumber: (number, options) => new Intl.NumberFormat(locale, options).format(number),
      }),
      [locale],
    );

    return <Context value={value}>{children}</Context>;
  }

  /** The current locale, `t()` and locale-aware formatters. Must be used under `<I18nProvider>`. */
  const useI18n = () => {
    const i18n = useContext(Context);
    if (!i18n) throw new Error('useI18n must be used under <I18nProvider>');
    return i18n;
  };

  return { I18nProvider, useI18n };
};
