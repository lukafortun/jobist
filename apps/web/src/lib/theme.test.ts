import { beforeEach, describe, expect, it } from 'vitest';
import startupScript from '../../public/theme.js?raw';
import { getTheme, setTheme } from './theme';

const applied = () => document.documentElement.dataset.theme;

beforeEach(() => {
  setTheme('system');
});

describe('theme', () => {
  it('follows the system by default, and when what is stored is not a theme', () => {
    expect(getTheme()).toBe('system');
    localStorage.setItem('jobist.theme', 'sepia');
    expect(getTheme()).toBe('system');
  });

  it('applies and remembers the choice', () => {
    setTheme('dark');
    expect(getTheme()).toBe('dark');
    expect(applied()).toBe('dark');
    setTheme('system');
    expect(getTheme()).toBe('system');
    expect(applied()).toBeUndefined();
  });

  it('is applied when a page loads, and when it changes in another tab', () => {
    setTheme('dark');
    delete document.documentElement.dataset.theme;
    window.eval(startupScript);
    expect(applied()).toBe('dark');

    localStorage.setItem('jobist.theme', 'light');
    window.dispatchEvent(new StorageEvent('storage'));
    expect(applied()).toBe('light');
  });
});
