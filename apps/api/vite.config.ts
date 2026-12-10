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
    // Integration tests start PostgreSQL in WebAssembly (PGlite) and migrate it in beforeAll: with several test files
    // doing so in parallel, next to the other projects' tests, it can take longer than the 10 s default.
    hookTimeout: 60_000,
  },
});
