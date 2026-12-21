/** Light or dark: the user's choice, for this browser. styles/theme.css has the colors. */

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

/** Also read by public/theme.js, which applies the choice when a page loads. */
const STORAGE_KEY = 'jobist.theme';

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
};
