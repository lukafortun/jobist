import { SITES, type SiteConfig } from '@jobist/sites';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSites } from './sites';
import { setServerUrl } from './storage';

const answer = (body: string, status = 200) => {
  const fetch = vi.fn(() => Promise.resolve(new Response(body, { status })));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

describe('loadSites', () => {
  beforeEach(() => setServerUrl('https://jobist.example.com'));
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the configuration of the user's server", async () => {
    const site: SiteConfig = { id: 'new', hosts: ['new.example'], selectors: { position: 'h1' } };
    const fetch = answer(JSON.stringify({ version: 1, sites: [site] }));
    expect(await loadSites()).toEqual([site]);
    expect(fetch).toHaveBeenCalledWith('https://jobist.example.com/sites.v1.json', expect.anything());
  });

  it('lets the server turn every site off', async () => {
    answer('{"version":1,"sites":[]}');
    expect(await loadSites()).toEqual([]);
  });

  it.each([
    ['an older server, which answers with its page', '<!doctype html><title>Jobist</title>', 200],
    ['a file of another version', '{"version":2,"sites":[]}', 200],
    ['an error', '{"version":1,"sites":[]}', 500],
  ])('falls back to its own configuration for %s', async (_, body, status) => {
    answer(body, status);
    expect(await loadSites()).toBe(SITES);
  });

  it('falls back to its own configuration when the server does not answer', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    expect(await loadSites()).toBe(SITES);
  });
});
