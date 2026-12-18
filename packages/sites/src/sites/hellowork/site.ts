import type { SiteConfig } from '../../types';

/** Tags under the title: the first list holds the city and the contract, the next one the salary, remote work… */
const CITY = '#offer-panel h1 ~ ul > li:first-child';
const TAGS = '#offer-panel div:has(> h1) ~ ul > li';

/** HelloWork. Its JobPosting has everything: the selectors only take the wording of the page where it says more. */
export const helloWork: SiteConfig = {
  id: 'hellowork',
  hosts: ['hellowork.com'],
  path: String.raw`/emplois/\d+\.html$`,
  selectors: {
    position: '[data-cy="jobTitle"]',
    company: '#offer-panel h1 a[href*="/entreprises/"]',
    location: { join: [CITY, { select: TAGS, match: '^télétravail' }], separator: ' · ' },
    salary: '[data-cy="salary-tag-button"]',
  },
};
