import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { manifest, type Browser } from './manifest';
import { MANIFEST_MESSAGES, messagesJson } from './manifest-messages';

/** Writes manifest.json for the browser being built (undefined keys left out), and its texts in each language. */
const writeManifest = (browser: Browser): Plugin => ({
  name: 'jobist-manifest',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'manifest.json', source: `${JSON.stringify(manifest(browser), null, 2)}\n` });
    for (const [locale, messages] of Object.entries(MANIFEST_MESSAGES)) {
      const source = `${JSON.stringify(messagesJson(messages), null, 2)}\n`;
      this.emitFile({ type: 'asset', fileName: `_locales/${locale}/messages.json`, source });
    }
  },
});

// One build per browser: `vite build --mode chrome` → dist/chrome, `--mode firefox` → dist/firefox. Load the folder as
// an unpacked extension (chrome://extensions) or a temporary add-on (about:debugging).
export default defineConfig(({ mode }) => {
  const browser: Browser = mode === 'firefox' ? 'firefox' : 'chrome';
  return {
    plugins: [react(), writeManifest(browser)],
    build: {
      outDir: `dist/${browser}`,
      emptyOutDir: true,
      rollupOptions: {
        input: { popup: 'popup.html', background: 'src/background.ts', 'site-theme': 'src/site-theme.ts' },
        // The manifest names the background script, and lib/theme.ts the one that runs on the site: no hash.
        output: { entryFileNames: ({ name }) => (name === 'popup' ? 'assets/[name]-[hash].js' : '[name].js') },
      },
    },
    test: {
      name: 'extension',
      environment: 'jsdom',
      setupFiles: ['./src/test-setup.ts'],
    },
  };
});
