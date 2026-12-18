/**
 * Reads job postings out of web pages: a generic parser for every site, and a configuration for those where it is not
 * enough. The configuration is data, not code: the web app publishes it and the extension reads it from the user's
 * server, so fixing a site takes a server release, not an extension one.
 *
 * @module
 */
import { parseGeneric } from './generic';
import { matchesSite, readPostingUrl, readSelectors } from './select';
import type { Posting, SiteConfig } from './types';

export { readSitesFile } from './file';
export { SITES, SITES_FILE, SITES_PATH } from './sites';
export type { FieldSelector, Pattern, Posting, SiteConfig, SitesFile, TextSelector } from './types';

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

/** The address of the posting shown at this URL: the page's own, unless the site's configuration knows better. */
export const postingUrl = (url: string, sites: SiteConfig[]): string => {
  const parsed = new URL(url);
  const site = sites.find((candidate) => matchesSite(candidate, parsed));
  return (site && readPostingUrl(site, parsed)) ?? url;
};

/** What the page says about the job: the generic parser, overridden by what the site's selectors find. */
export const parsePosting = (doc: Document, url: URL, sites: SiteConfig[]): Posting => {
  const site = sites.find((candidate) => matchesSite(candidate, url));
  return { ...fit(parseGeneric(doc)), ...(site && fit(readSelectors(doc, site))) };
};
