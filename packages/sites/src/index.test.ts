import { describe, expect, it } from 'vitest';
import { parsePosting } from './index';

const page = (head: string, body = '') =>
  new DOMParser().parseFromString(`<html><head>${head}</head><body>${body}</body></html>`, 'text/html');

const jobPosting = (job: object) => `<script type="application/ld+json">${JSON.stringify(job)}</script>`;

const url = new URL('https://jobs.example.com/offer/42');

describe('parsePosting', () => {
  it('reads the schema.org JobPosting', () => {
    const doc = page(
      jobPosting({
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        title: 'Backend developer',
        hiringOrganization: { '@type': 'Organization', name: 'Sirius Tech' },
        jobLocation: { '@type': 'Place', address: { addressLocality: 'Lyon', addressCountry: 'FR' } },
        baseSalary: {
          '@type': 'MonetaryAmount',
          currency: 'EUR',
          value: { '@type': 'QuantitativeValue', minValue: 45000, maxValue: 55000, unitText: 'YEAR' },
        },
        description: '<p>You will build <b>APIs</b>.</p><ul><li>Node</li><li>PostgreSQL</li></ul>',
      }),
    );
    expect(parsePosting(doc, url, [])).toEqual({
      position: 'Backend developer',
      company: 'Sirius Tech',
      location: 'Lyon, FR',
      salary: '45000–55000 EUR / year',
      description: 'You will build APIs.\nNode\nPostgreSQL',
    });
  });

  it('finds the JobPosting inside a @graph, among other blocks', () => {
    const doc = page(
      '<script type="application/ld+json">not json</script>' +
        jobPosting({ '@graph': [{ '@type': 'WebPage' }, { '@type': ['JobPosting'], title: 'Designer' }] }),
    );
    expect(parsePosting(doc, url, []).position).toBe('Designer');
  });

  it('marks remote jobs without a place', () => {
    const doc = page(jobPosting({ '@type': 'JobPosting', title: 'Dev', jobLocationType: 'TELECOMMUTE' }));
    expect(parsePosting(doc, url, []).location).toBe('Remote');
  });

  it('falls back to the page title when there is no JobPosting', () => {
    expect(parsePosting(page('<title> Some job </title>'), url, [])).toEqual({ position: 'Some job' });
    expect(parsePosting(page('<meta property="og:title" content="OG job"><title>T</title>'), url, [])).toEqual({
      position: 'OG job',
    });
  });

  it('adds the profile wanted after the description, unless already in it', () => {
    const job = { '@type': 'JobPosting', description: '<p>Build APIs.</p>' };
    expect(parsePosting(page(jobPosting({ ...job, qualifications: 'Knows SQL.' })), url, []).description).toBe(
      'Build APIs.\n\nKnows SQL.',
    );
    expect(parsePosting(page(jobPosting({ ...job, qualifications: 'Build APIs.' })), url, []).description).toBe(
      'Build APIs.',
    );
  });

  it('cuts fields to what an application accepts', () => {
    const doc = page(jobPosting({ '@type': 'JobPosting', title: 'x'.repeat(500), description: 'y'.repeat(40_000) }));
    const posting = parsePosting(doc, url, []);
    expect(posting.position).toHaveLength(200);
    expect(posting.description).toHaveLength(30_000);
  });
});
