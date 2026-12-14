import type { MessageKey, PartialMessages } from '@jobist/i18n';
import { en } from './locales/en';
import { fr } from './locales/fr';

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
