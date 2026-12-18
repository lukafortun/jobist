import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { sitesFile } from './sites-file';

export default defineConfig({
  plugins: [react(), sitesFile()],
  server: {
    // Same layout as nginx in production: /api/auth/login -> http://localhost:3000/auth/login
    proxy: {
      '/api': { target: 'http://localhost:3000', rewrite: (path) => path.replace(/^\/api/, '') },
    },
  },
  test: {
    name: 'web',
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
});
