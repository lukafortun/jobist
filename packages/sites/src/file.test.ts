import { describe, expect, it } from 'vitest';
import { readSitesFile, SITES, SITES_FILE } from './index';

const valid = { id: 'a', hosts: ['a.example'], selectors: { position: 'h1' } };
const read = (...sites: unknown[]) => readSitesFile({ version: 1, sites });

describe('readSitesFile', () => {
  it('reads every site of the file the server publishes, unchanged by JSON', () => {
    expect(readSitesFile(JSON.parse(JSON.stringify(SITES_FILE)))).toEqual(SITES);
  });

  it('refuses what is not a file of this version', () => {
    for (const file of [null, 'text', [], {}, { version: 2, sites: [] }, { version: 1 }]) {
      expect(readSitesFile(file)).toBeNull();
    }
    expect(read()).toEqual([]);
  });

  it('leaves out invalid sites, and keeps the others', () => {
    const invalid = [
      null,
      { ...valid, hosts: [] },
      { ...valid, selectors: { position: 42 } },
      { ...valid, path: '(' },
      { ...valid, ignore: '[' },
      { ...valid, postingUrl: [{ match: '(', url: 'https://a.example/$1' }] },
      { ...valid, selectors: { salary: { select: 'i', match: '(' } } },
      { ...valid, selectors: { salary: { join: [{ select: 'i', match: '(' }], separator: ' ' } } },
    ];
    expect(read(...invalid, valid)).toEqual([valid]);
  });

  it('accepts the keys a newer server may add', () => {
    expect(read({ ...valid, later: true })).toHaveLength(1);
  });
});
