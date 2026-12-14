import { createI18n, type I18nValue } from '@jobist/i18n';
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, MESSAGES, type Locale, type TranslationKey } from './config';

export { richText } from '@jobist/i18n';
export { DEFAULT_LOCALE, LOCALE_NAMES, LOCALES, type Locale, type TranslationKey } from './config';

export type I18n = I18nValue<Locale, TranslationKey>;

export const { I18nProvider, useI18n } = createI18n<Locale, TranslationKey>({
  messages: MESSAGES,
  defaultLocale: DEFAULT_LOCALE,
  defaultMessages: MESSAGES[DEFAULT_LOCALE],
  storageKey: LOCALE_STORAGE_KEY,
  onMissing: (key) => {
    if (import.meta.env.DEV) console.warn(`[i18n] missing message "${key}"`);
  },
});
