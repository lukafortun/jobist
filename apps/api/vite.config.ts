import { defineConfig } from 'vitest/config';

// Node build: npm dependencies stay external, workspace packages (@jobist/*) are bundled.
export default defineConfig({
  build: {
    ssr: 'src/index.ts',
    target: 'node22',
    outDir: 'dist',
    rollupOptions: {
      output: { entryFileNames: 'index.js' },
    },
  },
  test: {
    name: 'api',
    environment: 'node',
    passWithNoTests: true,
  },
});
