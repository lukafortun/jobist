import { screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setServerUrl } from '../../lib/storage';
import { fakeChromeState } from '../../test-chrome';
import { renderWithI18n } from '../../test-utils';
import { CurrentTab } from './CurrentTab';

afterEach(() => {
  vi.unstubAllGlobals();
});

it("reads the posting the way the user's server says to", async () => {
  await setServerUrl('https://jobist.example.com');
  fakeChromeState().tab = { id: 1, url: 'https://jobs.example.com/search?job=42', title: 'Search' };
  fakeChromeState().html = '<title>Search</title><b class="job">Developer</b><i class="employer">Acme</i>';
  const site = {
    id: 'example',
    hosts: ['example.com'],
    selectors: { position: '.job', company: '.employer' },
    postingUrl: [{ match: 'job=(\\d+)', url: 'https://jobs.example.com/jobs/$1' }],
  };
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify({ version: 1, sites: [site] })))));

  renderWithI18n(<CurrentTab quickSave={false} />);
  expect(await screen.findByLabelText('Position')).toHaveValue('Developer');
  expect(screen.getByLabelText('Company')).toHaveValue('Acme');
  expect(screen.getByTitle('https://jobs.example.com/jobs/42')).toBeInTheDocument();
});
