import { parsePosting, type Posting, type SiteConfig } from '@jobist/sites';
import { ext } from './ext';

/**
 * Reads the job posting open in a tab. The page's current HTML is copied (activeTab + scripting: only the tab the
 * user opened the popup on), then parsed here, inertly: no script of the page runs in the extension.
 * Pages the extension may not read (browser pages, stores) give an empty posting.
 */
export async function readPosting(tabId: number, url: string, sites: SiteConfig[]): Promise<Posting> {
  try {
    const [injection] = await ext.scripting.executeScript({
      target: { tabId },
      func: () => document.documentElement.outerHTML,
    });
    const html: unknown = injection?.result;
    if (typeof html !== 'string') return {};
    return parsePosting(new DOMParser().parseFromString(html, 'text/html'), new URL(url), sites);
  } catch {
    return {};
  }
}
