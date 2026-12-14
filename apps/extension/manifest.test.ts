import { describe, expect, it } from 'vitest';
import { manifest } from './manifest';
import { QUICK_SAVE_COMMAND } from './src/lib/quick-save';

describe('manifest', () => {
  it('declares the shortcut the background script listens to', () => {
    expect(Object.keys(manifest('chrome').commands)).toContain(QUICK_SAVE_COMMAND);
  });

  it('gives each browser the background script it supports', () => {
    expect(manifest('chrome').background).toEqual({ service_worker: 'background.js', type: 'module' });
    expect(manifest('firefox').background).toEqual({ scripts: ['background.js'], type: 'module' });
  });
});
