/**
 * Manifest of the extension, written for each browser at build time (vite.config.ts): Chromium and Firefox share
 * Manifest V3, and only differ in a few keys.
 */
import packageJson from './package.json' with { type: 'json' };
import { DEFAULT_LOCALE } from './src/i18n/config';

export type Browser = 'chrome' | 'firefox';

/** The manifest's version is numbers only: 0.2.0-alpha.1 → 0.2.0. */
const version = packageJson.version.replace(/-.*$/, '');

export const manifest = (browser: Browser) => ({
  manifest_version: 3,
  name: 'Jobist',
  // __MSG_…__: in the browser's language (manifest-messages.ts).
  default_locale: DEFAULT_LOCALE,
  description: '__MSG_description__',
  version,
  version_name: browser === 'chrome' ? packageJson.version : undefined,
  action: {
    default_popup: 'popup.html',
    default_title: 'Jobist',
    default_icon: { '16': 'icon-16.png', '32': 'icon-32.png', '48': 'icon-48.png' },
  },
  // Suggested keys: users can change them, and the browser leaves out those another extension took.
  commands: {
    _execute_action: { suggested_key: { default: 'Alt+Shift+J' }, description: '__MSG_openCommand__' },
    'save-posting': { suggested_key: { default: 'Alt+Shift+S' }, description: '__MSG_saveCommand__' },
  },
  background: {
    ...(browser === 'firefox' ? { scripts: ['background.js'] } : { service_worker: 'background.js' }),
    type: 'module',
  },
  // PNG: Chromium does not take SVG icons.
  icons: { '16': 'icon-16.png', '32': 'icon-32.png', '48': 'icon-48.png', '128': 'icon-128.png' },
  // activeTab: the current tab, only when the user opens the popup. scripting: copying that tab's HTML, so the site
  // parsers (src/sites) can read the posting. No access to any site upfront.
  permissions: ['storage', 'activeTab', 'scripting'],
  // Jobist is self-hosted: access to the user's server is asked for when they choose it, never for all sites upfront.
  optional_host_permissions: ['https://*/*', 'http://localhost/*', 'http://127.0.0.1/*'],
  content_security_policy: {
    // Argon2 (key derivation) runs as WebAssembly.
    extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'",
  },
  // 127: action.openPopup, for the shortcut that saves.
  minimum_chrome_version: browser === 'chrome' ? '127' : undefined,
  ...(browser === 'firefox' && {
    browser_specific_settings: {
      // 128: optional_host_permissions in Manifest V3.
      gecko: { id: 'extension@jobist.app', strict_min_version: '128.0' },
    },
  }),
});
