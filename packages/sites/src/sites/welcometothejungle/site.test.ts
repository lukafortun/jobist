import { describe, expect, it } from 'vitest';
import freelance from './fixtures/freelance.html?raw';
import unspecified from './fixtures/unspecified.html?raw';
import { parsePosting, SITES } from '../../index';
import { matchesSite } from '../../select';
import { welcomeToTheJungle } from './site';

/** Made-up postings with the structure of the real pages (fixtures/). */
const page = (html: string) => new DOMParser().parseFromString(html, 'text/html');

const url = new URL('https://www.welcometothejungle.com/fr/companies/acme/jobs/developer_lyon');

describe('Welcome to the Jungle', () => {
  it('handles job pages only', () => {
    expect(matchesSite(welcomeToTheJungle, url)).toBe(true);
    expect(matchesSite(welcomeToTheJungle, new URL('https://www.welcometothejungle.com/fr/companies/acme'))).toBe(false);
  });

  it('reads a posting, with the salary and remote work as the header words them', () => {
    const posting = parsePosting(page(freelance), url, SITES);
    expect(posting).toMatchObject({
      position: 'Formateur Numérique (H/F)',
      company: 'Acme',
      location: 'Lyon · Télétravail fréquent',
      salary: '< 70K € par an',
    });
    expect(posting.description).toBe('Former nos clients.\n\nPréparer les ateliers.\n\nVous aimez transmettre.');
  });

  it('finds every header field by its selectors alone, without the JobPosting', () => {
    const doc = page(freelance);
    doc.querySelector('script')?.remove();
    expect(parsePosting(doc, url, SITES)).toEqual({
      position: 'Formateur Numérique (H/F)',
      company: 'Acme',
      location: 'Lyon · Télétravail fréquent',
      salary: '< 70K € par an',
    });
  });

  it('leaves out what the posting does not specify', () => {
    const posting = parsePosting(page(unspecified), url, SITES);
    expect(posting).toMatchObject({
      position: 'Ingénieur Validation F/H',
      company: 'Acme',
      location: 'Élancourt',
    });
    expect(posting.salary).toBeUndefined();
    expect(posting.description).toBe('Valider nos équipements.');
  });
});
