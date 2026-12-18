import { describe, expect, it } from 'vitest';
import { fakeChromeState } from '../test-chrome';
import { readPosting } from './read-page';

describe('readPosting', () => {
  it("parses the tab's HTML", async () => {
    fakeChromeState().html = '<html><head><title>Backend developer</title></head><body></body></html>';
    expect(await readPosting(1, 'https://jobs.example.com/42', [])).toEqual({ position: 'Backend developer' });
  });

  it('gives an empty posting for pages the extension may not read', async () => {
    fakeChromeState().html = null;
    expect(await readPosting(1, 'https://chromewebstore.google.com/', [])).toEqual({});
  });
});
