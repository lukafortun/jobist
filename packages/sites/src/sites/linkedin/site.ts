import type { SiteConfig } from '../../types';

/**
 * LinkedIn, signed in. It gives no JobPosting, and generates its class names. The same selectors read both layouts:
 * the panel next to the search results (SemanticJobDetails), and the posting on its own page (JobDetails). Both show
 * other postings around, so everything is read from the panel, and the short fields from its header alone.
 */
const PANEL = '[data-sdui-screen$="JobDetails"]';

/** The header is found by its link to the company: that link's block, then the title, then the line of the city. */
const COMPANY_LINK = '[data-display-contents] > a[href*="/company/"]';
const COMPANY = `${PANEL} div:has(> ${COMPANY_LINK})`;
const HEADER = `${PANEL} div:has(> div > ${COMPANY_LINK})`;

/** Labels right after the header: salary, workplace, contract. Nothing but their text tells them apart. */
const LABELS = `${HEADER} + div a`;

const POSTING_URL = 'https://www.linkedin.com/jobs/view/$1/';

export const linkedIn: SiteConfig = {
  id: 'linkedin',
  hosts: ['linkedin.com'],
  path: '^/jobs/',
  selectors: {
    position: `${COMPANY} ~ div p`,
    company: `${HEADER} a[href*="/company/"]`,
    location: {
      join: [
        // "Nantes, Pays de la Loire, France · 2 weeks ago · 12 applicants".
        `${COMPANY} ~ p > span:first-child`,
        { select: LABELS, match: '^(sur site|hybride|à distance|on-site|hybrid|remote)$' },
      ],
      separator: ' · ',
    },
    salary: { select: LABELS, match: String.raw`\d.*[€$£]|[€$£].*\d` },
    // The whole section, heading included, not just the text box: LinkedIn may put lists inside a <p>, which HTML does not
    // allow, so they end up after the box in the copy of the page. The company's own text has the same markup.
    description: `${PANEL} div:has(> * > [data-testid="expandable-text-box"]):not([id^="JobDetails_AboutTheCompany"], [id^="JobDetails_AboutTheCompany"] *)`,
  },
  // Search results show the posting in a panel, and give its id in the address.
  postingUrl: [
    { match: String.raw`[?&]currentJobId=(\d+)(?:[&#]|$)`, url: POSTING_URL },
    { match: String.raw`^https?://[^/]+/jobs/view/(?:[^/?#]*-)?(\d+)/?(?:[?#]|$)`, url: POSTING_URL },
  ],
};
