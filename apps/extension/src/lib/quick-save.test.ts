import { describe, expect, it } from 'vitest';
import { fakeChromeState } from '../test-chrome';
import { requestQuickSave, takeQuickSave } from './quick-save';

describe('quick save', () => {
  it('opens the popup with a request it takes once', async () => {
    requestQuickSave();
    expect(fakeChromeState().popupsOpened).toBe(1);
    expect(await takeQuickSave()).toBe(true);
    expect(await takeQuickSave()).toBe(false);
  });

  it('is not asked for when the popup is opened normally, or much later', async () => {
    expect(await takeQuickSave()).toBe(false);
    requestQuickSave(1_000);
    expect(await takeQuickSave(60_000)).toBe(false);
    expect(await takeQuickSave(1_001)).toBe(false);
  });
});
