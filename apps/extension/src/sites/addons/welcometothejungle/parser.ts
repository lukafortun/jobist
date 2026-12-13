import type { SiteParser } from '../../types';

/** Item of the posting's header, found by its icon: the site's class names are generated, the icons' names are not. */
const headerItem = (icon: string) => `[data-testid="job-header"] div:has(> svg > use[href="#${icon}"])`;

/** Welcome to the Jungle. No selector for the description: its sections have no stable id, the JobPosting has it all. */
export const welcomeToTheJungle: SiteParser = {
  id: 'welcometothejungle',
  hosts: ['welcometothejungle.com'],
  path: /\/jobs\/./,
  selectors: {
    // The title also holds the company's name, after the position.
    position: '[data-testid="job-header"] h1 > :first-child',
    company: '[data-testid="job-header"] a[href*="/companies/"]',
    location: { join: [headerItem('map-marker-alt'), headerItem('house-user')], separator: ' · ' },
    salary: headerItem('coins'),
  },
  ignore: /non spécifié|not specified|no especificado/i,
};
