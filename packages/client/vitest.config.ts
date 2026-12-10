import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'client',
    // crypto.subtle (encryption) is there in Node, not in jsdom.
    environment: 'node',
  },
});
