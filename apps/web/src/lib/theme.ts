/** Light or dark: the user's choice, for this browser. styles/theme.css has the colors. */

import { useSyncExternalStore } from 'react';

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

/** Also read by public/theme.js, which applies the choice when a page loads. */
const STORAGE_KEY = 'jobist.theme';

/** Components showing the theme: several can be on screen (sidebar, settings). */
const listeners = new Set<() => void>();

/** The theme chosen; the system's if there is none, or if what is stored is not a theme. */
export const getTheme = (): Theme => {
  const stored = localStorage.getItem(STORAGE_KEY);
  return THEMES.find((theme) => theme === stored) ?? 'system';
};

/** Saves the theme and applies it at once. */
export const setTheme = (theme: Theme) => {
  if (theme === 'system') {
    localStorage.removeItem(STORAGE_KEY);
    delete document.documentElement.dataset.theme;
  } else {
    localStorage.setItem(STORAGE_KEY, theme);
    document.documentElement.dataset.theme = theme;
  }
  listeners.forEach((listener) => {
    listener();
  });
};

const DARK = '(prefers-color-scheme: dark)';
const systemIsDark = () => window.matchMedia(DARK).matches;
const isDark = () => {
  const theme = getTheme();
  return theme === 'system' ? systemIsDark() : theme === 'dark';
};

/** The theme changes here, in another tab, or with the system. */
const subscribe = (listener: () => void) => {
  const media = window.matchMedia(DARK);
  listeners.add(listener);
  window.addEventListener('storage', listener);
  media.addEventListener('change', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
    media.removeEventListener('change', listener);
  };
};

export const useTheme = () => useSyncExternalStore(subscribe, getTheme);
export const useIsDark = () => useSyncExternalStore(subscribe, isDark);

/** Switches between light and dark. Back on the system's own mode, the site follows the system again. */
export const toggleTheme = () => {
  const dark = !isDark();
  setTheme(dark === systemIsDark() ? 'system' : dark ? 'dark' : 'light');
};
