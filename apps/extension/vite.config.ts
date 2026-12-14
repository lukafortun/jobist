import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { manifest, type Browser } from './manifest';

/** Writes manifest.json for the browser being built (undefined keys left out). */
const writeManifest = (browser: Browser): Plugin => ({
  name: 'jobist-manifest',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'manifest.json', source: `${JSON.stringify(manifest(browser), null, 2)}\n` });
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
        input: { popup: 'popup.html', background: 'src/background.ts' },
        // The manifest names the background script: no hash.
        output: { entryFileNames: ({ name }) => (name === 'background' ? '[name].js' : 'assets/[name]-[hash].js') },
      },
    },
    test: {
      name: 'extension',
      environment: 'jsdom',
      setupFiles: ['./src/test-setup.ts'],
    },
  };
});
