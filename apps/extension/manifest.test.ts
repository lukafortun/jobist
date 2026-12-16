import { describe, expect, it } from 'vitest';
import { manifest, manifestVersion } from './manifest';
import { MANIFEST_MESSAGES } from './manifest-messages';
import { QUICK_SAVE_COMMAND } from './src/lib/quick-save';

describe('manifest', () => {
  it('declares the shortcut the background script listens to', () => {
    expect(Object.keys(manifest('chrome').commands)).toContain(QUICK_SAVE_COMMAND);
  });

  it('only refers to texts that exist in every language', () => {
    const names = [...JSON.stringify(manifest('chrome')).matchAll(/__MSG_(\w+?)__/g)].map((match) => match[1]);
    for (const messages of Object.values(MANIFEST_MESSAGES)) expect(Object.keys(messages)).toEqual(names);
  });

  it('numbers every version above the one before, as the stores require', () => {
    const order = ['0.3.0-alpha.1', '0.3.0-alpha.2', '0.3.0-alpha.10', '0.3.0-beta.1', '0.3.0-rc.1', '0.3.0', '0.3.1-alpha.1'];
    const numbers = order.map(manifestVersion);
    expect(numbers).toEqual(['0.3.0.1001', '0.3.0.1002', '0.3.0.1010', '0.3.0.2001', '0.3.0.3001', '0.3.0.4000', '0.3.1.1001']);
    // Compared number by number, as the browsers do: each one is above the one before.
    const rank = (version: string) => version.split('.').map((n) => n.padStart(5, '0')).join('.');
    const ranks = numbers.map(rank);
    expect([...ranks].sort()).toEqual(ranks);
    expect(new Set(ranks).size).toBe(ranks.length);
    expect(() => manifestVersion('0.3.0-dev')).toThrow();
  });

  it('gives each browser the background script it supports', () => {
    expect(manifest('chrome').background).toEqual({ service_worker: 'background.js', type: 'module' });
    expect(manifest('firefox').background).toEqual({ scripts: ['background.js'], type: 'module' });
  });
});
