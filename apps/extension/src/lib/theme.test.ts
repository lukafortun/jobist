import { beforeEach, describe, expect, it } from 'vitest';
import { fakeChromeState } from '../test-chrome';
import { followSiteTheme, getTheme, setTheme } from './theme';
import { connect, disconnect } from './vault';

const SERVER = 'https://jobist.example.com';
const visit = (siteTheme: unknown, url = `${SERVER}/app`) => followSiteTheme({ siteTheme }, url);

beforeEach(() => {
  fakeChromeState().local.set('serverUrl', SERVER);
});

describe('theme', () => {
  it('is the browser’s by default', async () => {
    expect(await getTheme()).toBe('system');
    fakeChromeState().local.set('theme', 'sepia');
    expect(await getTheme()).toBe('system');
  });

  it('follows the site when its theme changes', async () => {
    await visit('dark');
    expect(await getTheme()).toBe('dark');
    await visit('system');
    expect(await getTheme()).toBe('system');
  });

  it('keeps the choice made in the popup until the site’s theme changes', async () => {
    await setTheme('light');
    await visit('system');
    expect(await getTheme()).toBe('light');
    await visit('dark');
    await setTheme('light');
    await visit('dark');
    expect(await getTheme()).toBe('light');
    await visit('system');
    expect(await getTheme()).toBe('system');
  });

  it('ignores other sites, like another port of the same host, and other messages', async () => {
    await visit('dark', `${SERVER}:8443/`);
    await followSiteTheme({ siteTheme: 'dark' }, undefined);
    await followSiteTheme('dark', SERVER);
    expect(await getTheme()).toBe('system');
  });

  it('watches the server the extension is connected to, and only that one', async () => {
    const fetchBefore = globalThis.fetch;
    globalThis.fetch = () => Promise.resolve(new Response(JSON.stringify({ version: '0.3.0' })));
    await connect('jobist.example.com');
    await connect('other.example.com');
    globalThis.fetch = fetchBefore;
    expect(fakeChromeState().contentScripts).toMatchObject([{ matches: ['https://other.example.com/*'], js: ['site-theme.js'] }]);
    await disconnect();
    expect(fakeChromeState().contentScripts).toEqual([]);
  });
});
