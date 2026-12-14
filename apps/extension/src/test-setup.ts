import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { fakeChrome, resetFakeChrome } from './test-chrome';

// The extension APIs, faked in memory (src/test-chrome.ts): installed before any module reads them, emptied before
// every test.
(globalThis as { chrome?: unknown }).chrome = fakeChrome;

beforeEach(() => {
  resetFakeChrome();
});

afterEach(() => {
  cleanup();
});
