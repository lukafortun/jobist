import { describe, expect, it } from 'vitest';
import { parsePosting, postingUrl, type SiteConfig } from './index';
import { matchesSite, readSelectors } from './select';

const page = (body: string) => new DOMParser().parseFromString(`<title>Page title</title>${body}`, 'text/html');

const site = (selectors: SiteConfig['selectors'], more: Partial<SiteConfig> = {}): SiteConfig => ({
  id: 'example',
  hosts: ['example.com'],
  selectors,
  ...more,
});

describe('matchesSite', () => {
  it('covers the domain and its subdomains, not lookalikes', () => {
    expect(matchesSite(site({}), new URL('https://example.com/a'))).toBe(true);
    expect(matchesSite(site({}), new URL('https://jobs.example.com/a'))).toBe(true);
    expect(matchesSite(site({}), new URL('https://notexample.com/a'))).toBe(false);
    expect(matchesSite(site({}), new URL('https://example.com.evil.test/a'))).toBe(false);
  });

  it('can be limited to the job pages', () => {
    const jobs = site({}, { path: '^/jobs/' });
    expect(matchesSite(jobs, new URL('https://example.com/jobs/42'))).toBe(true);
    expect(matchesSite(jobs, new URL('https://example.com/about'))).toBe(false);
  });
});

describe('readSelectors', () => {
  it('reads fields by id and class, skipping elements without text', () => {
    const doc = page('<h1 id="title"> Dev\n  <b>senior</b></h1><a class="company"><img></a><a class="company">Acme</a>');
    expect(readSelectors(doc, site({ position: '#title', company: '.company' }))).toEqual({
      position: 'Dev senior',
      company: 'Acme',
    });
  });

  it('tries the selectors of a list in order', () => {
    const doc = page('<i class="new">50k</i><i class="old">40k</i>');
    expect(readSelectors(doc, site({ salary: ['#gone', '.new', '.old'] })).salary).toBe('50k');
  });

  it('joins the texts it finds', () => {
    const doc = page('<i class="city">Lyon</i><i class="remote">Remote</i>');
    const location = (join: string[]) => readSelectors(doc, site({ location: { join, separator: ' · ' } })).location;
    expect(location(['.city', '.remote'])).toBe('Lyon · Remote');
    expect(location(['.city', '.gone'])).toBe('Lyon');
  });

  it('keeps the line breaks of the description', () => {
    const doc = page('<div id="d"><p>Build APIs.</p><ul><li>Node</li><li>SQL</li></ul></div>');
    expect(readSelectors(doc, site({ description: '#d' })).description).toBe('Build APIs.\nNode\nSQL');
  });

  it('skips the texts to ignore', () => {
    const doc = page('<i class="salary">Salary: not specified</i>');
    expect(readSelectors(doc, site({ salary: '.salary' }, { ignore: 'not specified' })).salary).toBeUndefined();
  });
});

describe('parsePosting with a site', () => {
  const url = new URL('https://example.com/jobs/42');

  it('overrides the generic parser only with what it finds, on its own site', () => {
    const override = site({ company: '.company', position: '#gone', location: { join: ['#gone'], separator: ' ' } });
    const doc = page('<b class="company">Acme</b>');
    expect(parsePosting(doc, url, [override])).toEqual({ company: 'Acme', position: 'Page title' });
    expect(parsePosting(doc, new URL('https://other.test/'), [override])).toEqual({ position: 'Page title' });
  });

  it('survives an invalid selector, without losing the other fields', () => {
    const doc = page('<b class="company">Acme</b>');
    expect(parsePosting(doc, url, [site({ position: 'h1[', company: '.company' })])).toEqual({
      company: 'Acme',
      position: 'Page title',
    });
  });
});

describe('postingUrl', () => {
  const rule = (url: string) => [site({}, { postingUrl: [{ match: String.raw`[?&]job=([^&]+)`, url }] })];
  const page = 'https://example.com/search?job=4/2';

  it('builds the address of the posting from what the rule captures', () => {
    expect(postingUrl(page, rule('https://example.com/jobs/$1'))).toBe('https://example.com/jobs/4%2F2');
    expect(postingUrl('https://example.com/about', rule('https://example.com/jobs/$1'))).toBe('https://example.com/about');
  });

  it('never leaves the site', () => {
    for (const url of ['https://evil.test/$1', 'javascript:alert($1)', 'http://example.com/$1', '$1']) {
      expect(postingUrl(page, rule(url))).toBe(page);
    }
  });
});
