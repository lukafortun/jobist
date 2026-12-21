import { useState } from 'react';
import { useI18n } from '../../i18n';
import { applyTheme, setTheme } from '../../lib/theme';

const systemIsDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

/** What is on screen: the theme applied by main.tsx, or the browser's. */
const isDark = () => {
  const { theme } = document.documentElement.dataset;
  return theme === undefined ? systemIsDark() : theme === 'dark';
};

/** Switches between light and dark. Back on the browser's own mode, the popup follows the browser again. */
export function ThemeToggle() {
  const { t } = useI18n();
  const [dark, setDark] = useState(isDark);
  const label = t(dark ? 'theme.toLight' : 'theme.toDark');

  const toggle = () => {
    const next = !dark;
    const theme = next === systemIsDark() ? 'system' : next ? 'dark' : 'light';
    applyTheme(theme);
    void setTheme(theme);
    setDark(next);
  };

  return (
    <button type="button" className="theme-toggle" aria-label={label} title={label} onClick={toggle}>
      {/* Sun and moon of Lucide, the web app's icons. */}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </>
        ) : (
          <path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />
        )}
      </svg>
    </button>
  );
}
