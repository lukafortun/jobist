/**
 * Manifest of the extension, written for each browser at build time (vite.config.ts): Chromium and Firefox share
 * Manifest V3, and only differ in a few keys.
 */
import packageJson from './package.json' with { type: 'json' };
import { DEFAULT_LOCALE } from './src/i18n/config';

export type Browser = 'chrome' | 'firefox';

const PRERELEASES = { alpha: 1000, beta: 2000, rc: 3000 } as const;
/** What a release gets as 4th number: above every pre-release of the same version. */
const RELEASE = 4000;

/**
 * The manifest's version is up to four numbers, and the stores refuse an upload whose version is not above the last
 * one. The pre-release goes in the 4th number, so that every version of package.json ranks right:
 * 0.3.0-alpha.1 → 0.3.0.1001, 0.3.0-alpha.2 → 0.3.0.1002, 0.3.0-beta.1 → 0.3.0.2001, 0.3.0-rc.1 → 0.3.0.3001,
 * 0.3.0 → 0.3.0.4000.
 */
export function manifestVersion(semver: string): string {
  const match = /^(\d+\.\d+\.\d+)(?:-(alpha|beta|rc)\.(\d+))?$/.exec(semver);
  if (!match) throw new Error(`Unsupported version for the extension: ${semver} (expected 1.2.3 or 1.2.3-alpha.4)`);
  const [, core = '', stage, number = '0'] = match;
  if (Number(number) >= 1000) throw new Error(`Pre-release number too high: ${semver}`);
  const build = stage ? PRERELEASES[stage as keyof typeof PRERELEASES] + Number(number) : RELEASE;
  return `${core}.${String(build)}`;
}

const version = manifestVersion(packageJson.version);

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
  // parsers (packages/sites) can read the posting. No access to any site upfront.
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
      gecko: {
        id: 'extension@jobist.org',
        // 140: data_collection_permissions (older versions would install without showing it).
        strict_min_version: '140.0',
        // Shown to the user at install. What goes to the user's Jobist server: their email, a key derived from their
        // password (to log in), and the job postings they save: the page's content and address, encrypted in the
        // extension before they are sent.
        data_collection_permissions: {
          required: ['personallyIdentifyingInfo', 'authenticationInfo', 'websiteContent', 'browsingActivity'],
        },
      },
      // Firefox for Android shows data_collection_permissions from 142 on.
      gecko_android: { strict_min_version: '142.0' },
    },
  }),
});
