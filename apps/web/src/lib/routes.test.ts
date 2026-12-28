import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pageAt } from './routes';

const PAGES = {
  '/': 'landing',
  '/privacy': 'privacy',
  '/app': 'vault',
  '/app/saved': 'vault',
  '/register': 'vault',
  '/verify': 'vault',
  '/recover': 'vault',
  '/application': 'not-found',
  '/anything': 'not-found',
  '/privacy/more': 'not-found',
} as const;

describe('the pages of the site', () => {
  it.each(Object.entries(PAGES))('%s is %s', (pathname, page) => {
    expect(pageAt(pathname)).toBe(page);
  });

  it.each(Object.entries(PAGES))('nginx agrees on whether %s exists', (pathname, page) => {
    const pattern = /# Pages of the app[^]*?location ~ (\S+) \{/.exec(readFileSync('apps/web/nginx.conf', 'utf8'))?.[1];
    expect(new RegExp(pattern ?? '').test(pathname)).toBe(page !== 'not-found');
  });
});
