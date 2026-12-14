import { describe, expect, it } from 'vitest';
import { manifest } from './manifest';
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

  it('gives each browser the background script it supports', () => {
    expect(manifest('chrome').background).toEqual({ service_worker: 'background.js', type: 'module' });
    expect(manifest('firefox').background).toEqual({ scripts: ['background.js'], type: 'module' });
  });
});
