import { describe, expect, it } from 'vitest';
import { shortUrl } from './format';

describe('shortUrl', () => {
  it('keeps the host and the first path segment', () => {
    expect(shortUrl('https://www.hellowork.com/emploi/offre/123456.html')).toBe('hellowork.com/emploi/…');
    expect(shortUrl('https://www.linkedin.com/jobs/view/42?ref=x')).toBe('linkedin.com/jobs/…');
    expect(shortUrl('https://example.com/careers')).toBe('example.com/careers');
    expect(shortUrl('https://example.com/careers?id=3')).toBe('example.com/careers/…');
    expect(shortUrl('https://example.com/')).toBe('example.com');
  });

  it('leaves anything that is not a URL as it is', () => {
    expect(shortUrl('not a url')).toBe('not a url');
  });
});
