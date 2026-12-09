import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The manifest is copied from public/. Load dist/ as an unpacked extension.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: { popup: 'popup.html' },
    },
  },
  test: {
    name: 'extension',
    environment: 'jsdom',
    passWithNoTests: true,
  },
});
