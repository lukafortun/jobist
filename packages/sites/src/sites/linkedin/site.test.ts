import { describe, expect, it } from 'vitest';
import fullPage from './fixtures/full-page.html?raw';
import searchResults from './fixtures/search-results.html?raw';
import { parsePosting, postingUrl, SITES } from '../../index';

const url = new URL('https://www.linkedin.com/jobs/search-results/?currentJobId=42&keywords=java');
const page = () => new DOMParser().parseFromString(searchResults, 'text/html');

describe('LinkedIn', () => {
  it('reads the posting of the panel, not the list of results', () => {
    expect(parsePosting(page(), url, SITES)).toEqual({
      position: 'Développeur Java',
      company: 'Acme',
      location: 'Nantes, Pays de la Loire, France · Hybride',
      salary: '45K € par an - 50K € par an',
      description: 'À propos de l’offre d’emploi\n\nVos missions\n\nAu programme :\ncréer des API\nles tester\n\nRejoins-nous !',
    });
  });

  it('reads a posting on its own page', () => {
    const doc = new DOMParser().parseFromString(fullPage, 'text/html');
    const own = new URL('https://www.linkedin.com/jobs/view/43/');
    const expected = {
      position: 'Ingénieur DevOps',
      company: 'Acme',
      location: 'Nantes, Pays de la Loire, France · Sur site',
      description: 'À propos de l’offre d’emploi\n\nAutomatiser les déploiements.\nCI/CD',
    };
    expect(parsePosting(doc, own, SITES)).toEqual({ ...expected, salary: '42K € par an' });

    // Without a salary, those of the other postings further down must not be taken for it.
    doc.querySelector('#salary')?.remove();
    expect(parsePosting(doc, own, SITES)).toEqual(expected);
  });

  it("does not take the company's text for a missing description", () => {
    const doc = page();
    doc.querySelector('[data-testid="expandable-text-box"]')?.closest('div')?.remove();
    expect(parsePosting(doc, url, SITES).description).toBeUndefined();
  });

  it('gives the same address to a posting wherever it is opened from', () => {
    const expected = 'https://www.linkedin.com/jobs/view/42/';
    expect(postingUrl(url.href, SITES)).toBe(expected);
    expect(postingUrl('https://www.linkedin.com/jobs/view/42/?trackingId=x&eBP=y', SITES)).toBe(expected);
    expect(postingUrl('https://fr.linkedin.com/jobs/view/developpeur-java-at-acme-42', SITES)).toBe(expected);
    expect(postingUrl('https://www.linkedin.com/jobs/', SITES)).toBe('https://www.linkedin.com/jobs/');
    expect(postingUrl('https://example.com/a?b=c', SITES)).toBe('https://example.com/a?b=c');
  });
});
