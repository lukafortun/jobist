/**
 * Languages of the emails.
 *
 * @module
 */

/** Same languages as the web app (apps/web/src/i18n/config.ts). */
export const MAIL_LOCALES = ["en", "fr"] as const;
export type MailLocale = (typeof MAIL_LOCALES)[number];

/** The language asked for if emails exist in it, else English. */
export const toMailLocale = (requested?: string): MailLocale => MAIL_LOCALES.find((locale) => locale === requested) ?? "en";
