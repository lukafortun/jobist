import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'sites',
    environment: 'jsdom',
  },
});
