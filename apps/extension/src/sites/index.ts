import { helloWork } from './addons/hellowork/parser';
import { linkedIn } from './addons/linkedin/parser';
import { welcomeToTheJungle } from './addons/welcometothejungle/parser';
import { parseGeneric } from './generic';
import { matchesSite, readSelectors } from './select';
import type { Posting, SiteParser } from './types';

export type { FieldSelector, Posting, SiteParser, TextSelector } from './types';

/**
 * The site parsers, one folder per site in addons/: `parser.ts` exporting a SiteParser, `parser.test.ts`, and
 * `fixtures/` with made-up postings that have the structure of the real pages. To support a site, add its folder and
 * list it here.
 */
export const SITE_PARSERS: SiteParser[] = [helloWork, linkedIn, welcomeToTheJungle];

/** Maximum lengths of the application's fields (@jobist/shared). */
const LIMITS: Record<keyof Posting, number> = {
  company: 200,
  position: 200,
  location: 200,
  salary: 200,
  description: 30_000,
};

/** Drops empty fields and cuts the others to what an application accepts. */
const fit = (posting: Posting): Posting =>
  Object.fromEntries(
    Object.entries(posting)
      .map(([key, value]) => [key, typeof value === 'string' ? value.trim().slice(0, LIMITS[key as keyof Posting]) : ''])
      .filter(([, value]) => value),
  ) as Posting;

/** The address of the posting shown at this URL: the page's own, unless the site's addon knows better. */
export const postingUrl = (url: string, parsers: SiteParser[] = SITE_PARSERS): string => {
  const parsed = new URL(url);
  return parsers.find((parser) => matchesSite(parser, parsed))?.postingUrl?.(parsed) ?? url;
};

/** What the page says about the job: the generic parser, overridden by what the site's selectors find. */
export const parsePosting = (doc: Document, url: URL, parsers: SiteParser[] = SITE_PARSERS): Posting => {
  const site = parsers.find((parser) => matchesSite(parser, url));
  return { ...fit(parseGeneric(doc)), ...(site && fit(readSelectors(doc, site))) };
};
