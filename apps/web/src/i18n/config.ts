import { en } from './locales/en';
import { fr } from './locales/fr';
import type { MessageKey, PartialMessages } from './types';

export type Messages = typeof en;
export type TranslationKey = MessageKey<Messages>;

/** Supported locales. To add one: create `locales/<code>.ts` like `fr.ts`, and list it here. */
export const MESSAGES = { en, fr } satisfies Record<string, PartialMessages<Messages>>;
export type Locale = keyof typeof MESSAGES;
export const LOCALES = Object.keys(MESSAGES) as Locale[];
export const DEFAULT_LOCALE: Locale = 'en';

/** Each language in its own language, so anyone can find theirs whatever the current one. */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', fr: 'Français' };

/** The user's choice, kept across visits. */
export const LOCALE_STORAGE_KEY = 'jobist.locale';

const isLocale = (value: unknown): value is Locale => typeof value === 'string' && value in MESSAGES;

/** The saved choice, else the first browser language we support (`fr-CA` → `fr`), else the default. */
export const detectLocale = (): Locale => {
  const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
  if (isLocale(saved)) return saved;
  for (const language of navigator.languages) {
    const base = language.toLowerCase().split('-')[0];
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
};

export const saveLocale = (locale: Locale) => {
  localStorage.setItem(LOCALE_STORAGE_KEY, locale);
};

export const parseLocale = (value: unknown): Locale | null => (isLocale(value) ? value : null);
