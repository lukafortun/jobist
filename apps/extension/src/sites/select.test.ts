import { describe, expect, it } from 'vitest';
import { parsePosting, type SiteParser } from './index';
import { matchesSite, readSelectors } from './select';

const page = (body: string) => new DOMParser().parseFromString(`<title>Page title</title>${body}`, 'text/html');

const site = (selectors: SiteParser['selectors'], more: Partial<SiteParser> = {}): SiteParser => ({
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
    const jobs = site({}, { path: /^\/jobs\// });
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
    expect(readSelectors(doc, site({ salary: '.salary' }, { ignore: /not specified/i })).salary).toBeUndefined();
  });
});

describe('parsePosting with an addon', () => {
  const url = new URL('https://example.com/jobs/42');

  it('overrides the generic parser only with what it finds, on its own site', () => {
    const addon = site({ company: '.company', position: '#gone', location: { join: ['#gone'], separator: ' ' } });
    const doc = page('<b class="company">Acme</b>');
    expect(parsePosting(doc, url, [addon])).toEqual({ company: 'Acme', position: 'Page title' });
    expect(parsePosting(doc, new URL('https://other.test/'), [addon])).toEqual({ position: 'Page title' });
  });

  it('survives an invalid selector, without losing the other fields', () => {
    const doc = page('<b class="company">Acme</b>');
    expect(parsePosting(doc, url, [site({ position: 'h1[', company: '.company' })])).toEqual({
      company: 'Acme',
      position: 'Page title',
    });
  });
});
