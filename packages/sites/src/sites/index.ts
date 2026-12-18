import type { SiteConfig, SitesFile } from '../types';
import { helloWork } from './hellowork/site';
import { linkedIn } from './linkedin/site';
import { welcomeToTheJungle } from './welcometothejungle/site';

/**
 * The sites, one folder each: `site.ts` exporting a SiteConfig, `site.test.ts`, and `fixtures/` with made-up postings
 * that have the structure of the real pages. To support a site, add its folder and list it here.
 */
export const SITES: SiteConfig[] = [helloWork, linkedIn, welcomeToTheJungle];

/**
 * Where a server publishes {@link SITES}: the web app's build writes the file, the extension reads it. Released
 * extensions rely on this address and on the format. Adding optional keys is fine (older extensions ignore them); for
 * any other change, publish a second file (sites.v2.json) and keep this one.
 */
export const SITES_PATH = '/sites.v1.json';

export const SITES_FILE: SitesFile = { version: 1, sites: SITES };
