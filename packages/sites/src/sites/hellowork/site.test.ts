import { describe, expect, it } from 'vitest';
import posting from './fixtures/posting.html?raw';
import { parsePosting, SITES } from '../../index';
import { matchesSite } from '../../select';
import { helloWork } from './site';

const url = new URL('https://www.hellowork.com/fr-fr/emplois/42.html');

describe('HelloWork', () => {
  it('handles postings only', () => {
    expect(matchesSite(helloWork, url)).toBe(true);
    expect(matchesSite(helloWork, new URL('https://www.hellowork.com/fr-fr/emplois/recherche.html'))).toBe(false);
  });

  it('reads the fields as the page words them', () => {
    expect(parsePosting(new DOMParser().parseFromString(posting, 'text/html'), url, SITES)).toEqual({
      position: 'Développeur Java H/F',
      company: 'Acme',
      location: 'Nantes - 44 · Télétravail partiel',
      salary: '45 000 - 50 000 € / an',
    });
  });
});
