/**
 * French: the default locale, and the reference for the others. Every key exists here; other locales can lack some,
 * which then show in French.
 *
 * Group messages by screen or component, e.g.:
 *
 *   landing: {
 *     hero: { title: 'Suivez votre recherche d’emploi, sans prise de tête.' },
 *     count: { one: '{count} candidature', other: '{count} candidatures' },
 *   },
 *
 * then `t('landing.hero.title')`, `t('landing.count', { count: 3 })`.
 */
export const fr = {
  common: {
    appName: 'Jobist',
  }
};
