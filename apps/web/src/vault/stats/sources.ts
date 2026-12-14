/** Names of the job sites we know, by domain (subdomains included). Others show under their domain. */
const SITES: Record<string, string> = {
  'apec.fr': 'APEC',
  'cadremploi.fr': 'Cadremploi',
  'francetravail.fr': 'France Travail',
  'pole-emploi.fr': 'France Travail',
  'free-work.com': 'Free-Work',
  'glassdoor.com': 'Glassdoor',
  'glassdoor.fr': 'Glassdoor',
  'hellowork.com': 'HelloWork',
  'indeed.com': 'Indeed',
  'indeed.fr': 'Indeed',
  'lesjeudis.com': 'LesJeudis',
  'linkedin.com': 'LinkedIn',
  'meteojob.com': 'Meteojob',
  'welcometothejungle.com': 'Welcome to the Jungle',
};

/** The site a posting comes from, by its URL; null without a (valid) URL. */
export const sourceOf = (url: string | undefined): string | null => {
  if (url === undefined || !URL.canParse(url)) return null;
  const host = new URL(url).hostname.replace(/^www\./, '');
  const known = Object.keys(SITES).find((domain) => host === domain || host.endsWith(`.${domain}`));
  return known === undefined ? host : (SITES[known] ?? host);
};
