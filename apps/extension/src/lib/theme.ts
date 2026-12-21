/**
 * Light or dark. The extension follows the theme picked on the Jobist site, until the popup's button changes it: the
 * last change wins. The site itself is never changed from here.
 */
import { ext } from './ext';
import { getServerUrl } from './storage';

const THEMES = ['system', 'light', 'dark'] as const;
/** `system`: like the browser. */
export type Theme = (typeof THEMES)[number];

/** What the script on the site (site-theme.ts) tells the background script. */
export interface SiteThemeMessage {
  siteTheme: Theme;
}

const toTheme = (value: unknown): Theme => THEMES.find((theme) => theme === value) ?? 'system';

export const getTheme = async (): Promise<Theme> => toTheme((await ext.storage.local.get('theme')).theme);

export const setTheme = (theme: Theme) => ext.storage.local.set({ theme });

/** Shows a theme in this page (popup.css has the colors). */
export const applyTheme = (theme: Theme) => {
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
};

/**
 * Takes the site's theme when it is not the one seen last time: merely visiting the site must not undo the popup's
 * button. Only listens to the user's server, since access to it covers every port of its host.
 */
export const followSiteTheme = async (message: unknown, pageUrl: string | undefined) => {
  if (typeof message !== 'object' || message === null || !('siteTheme' in message)) return;
  if (pageUrl === undefined || new URL(pageUrl).origin !== (await getServerUrl())) return;
  const siteTheme = toTheme(message.siteTheme);
  if (siteTheme === toTheme((await ext.storage.local.get('siteTheme')).siteTheme)) return;
  await ext.storage.local.set({ siteTheme, theme: siteTheme });
};

const SCRIPT_ID = 'site-theme';

/** Stops running the script on the site. */
export const unwatchSite = () => ext.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] }).catch(() => undefined);

/**
 * Runs site-theme.ts on the pages of the server, from their next load on. The browser remembers it across restarts,
 * but not across updates of the extension. Not worth failing a connection for: errors are ignored.
 */
export const watchSite = async (originPattern: string) => {
  await unwatchSite();
  await ext.scripting
    .registerContentScripts([{ id: SCRIPT_ID, matches: [originPattern], js: ['site-theme.js'], runAt: 'document_end' }])
    .catch(() => undefined);
};
