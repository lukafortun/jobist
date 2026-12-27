import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { fakeChrome, resetFakeChrome } from './test-chrome';

// The extension APIs, faked in memory (src/test-chrome.ts): installed before any module reads them, emptied before
// every test.
(globalThis as { chrome?: unknown }).chrome = fakeChrome;

// jsdom has no matchMedia: a browser in light mode. (Some tests run without a window.)
if (typeof window !== 'undefined') window.matchMedia = (media) => ({ media, matches: false }) as MediaQueryList;
// Nor scrollIntoView.
if (typeof Element !== 'undefined') Element.prototype.scrollIntoView = () => undefined;

beforeEach(() => {
  resetFakeChrome();
});

afterEach(() => {
  cleanup();
});
