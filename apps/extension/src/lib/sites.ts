import { readSitesFile, SITES, SITES_PATH, type SiteConfig } from '@jobist/sites';
import { getServerUrl } from './storage';

/** How long the popup waits for the server's file before doing without it. */
const TIMEOUT_MS = 2000;

/**
 * How to read each job site: as the user's server says, so that a site can be fixed without a new version of the
 * extension. The configuration built into the extension stands in when the server has none (too old), or does not
 * answer in time.
 *
 * Read each time the popup opens. The browser's cache avoids downloading the file again: the server only confirms that
 * it has not changed.
 */
export async function loadSites(): Promise<SiteConfig[]> {
  const serverUrl = await getServerUrl();
  if (!serverUrl) return SITES;
  try {
    const response = await fetch(`${serverUrl}${SITES_PATH}`, {
      credentials: 'omit',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // A server without the file answers with the web app's page: not JSON.
    return (response.ok ? readSitesFile(await response.json()) : null) ?? SITES;
  } catch {
    return SITES;
  }
}
