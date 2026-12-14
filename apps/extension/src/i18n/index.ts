import { createI18n, type I18nValue } from '@jobist/i18n';
import { DEFAULT_LOCALE, MESSAGES, type Locale, type TranslationKey } from './config';

export { richText } from '@jobist/i18n';
export { LOCALE_NAMES, LOCALES, type Locale, type TranslationKey } from './config';

export type I18n = I18nValue<Locale, TranslationKey>;

/** The choice is kept in the extension's own localStorage: it is not the web app's, which has another origin. */
export const { I18nProvider, useI18n } = createI18n<Locale, TranslationKey>({
  messages: MESSAGES,
  defaultLocale: DEFAULT_LOCALE,
  defaultMessages: MESSAGES[DEFAULT_LOCALE],
  storageKey: 'jobist.locale',
});
