/**
 * Runs on the pages of the user's Jobist server (lib/theme.ts registers it): tells the extension the theme picked
 * there, and nothing else. The site keeps it on <html data-theme>, absent when it follows the system.
 *
 * Browsers run it as a plain script: it can only import types.
 */
import type { SiteThemeMessage } from './lib/theme';

const report = () => {
  const theme = document.documentElement.dataset.theme;
  const message: SiteThemeMessage = { siteTheme: theme === 'light' || theme === 'dark' ? theme : 'system' };
  try {
    void chrome.runtime.sendMessage(message).catch(() => undefined);
  } catch {
    // The extension was updated or removed since the page loaded: nobody is listening any more.
    observer.disconnect();
  }
};

const observer = new MutationObserver(report);
observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
report();
