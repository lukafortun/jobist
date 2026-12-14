import type { Locale } from './src/i18n/config';

/**
 * Texts of the manifest, shown by the browser (extensions page, shortcuts), always in the browser's language. Written to
 * `_locales/<locale>/messages.json` at build time; the manifest refers to them as `__MSG_<name>__`.
 */
export const MANIFEST_MESSAGES = {
  en: {
    description: 'Save job postings to your Jobist vault, encrypted in your browser.',
    openCommand: 'Open Jobist',
    saveCommand: 'Save the current job posting',
  },
  fr: {
    description: 'Sauvegardez des annonces dans votre coffre Jobist, chiffrées dans votre navigateur.',
    openCommand: 'Ouvrir Jobist',
    saveCommand: 'Sauvegarder l’annonce affichée',
  },
} satisfies Record<Locale, Record<'description' | 'openCommand' | 'saveCommand', string>>;

/** The content of a messages.json. */
export const messagesJson = (messages: Record<string, string>) =>
  Object.fromEntries(Object.entries(messages).map(([name, message]) => [name, { message }]));
