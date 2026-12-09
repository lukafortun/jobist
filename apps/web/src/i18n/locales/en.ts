/**
 * English: the default locale, and the reference for the others. Every key exists here; other locales can lack some,
 * which then show in English.
 *
 * Group messages by screen or component, e.g.:
 *
 *   landing: {
 *     hero: { title: 'Track your job search, without the headache.' },
 *     count: { one: '{count} application', other: '{count} applications' },
 *   },
 *
 * then `t('landing.hero.title')`, `t('landing.count', { count: 3 })`.
 */
export const en = {
  common: {
    appName: 'Jobist',
  },
};
