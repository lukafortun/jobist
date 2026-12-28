import { Moon, Sun } from 'lucide-react';
import { useI18n } from './i18n';
import { toggleTheme, useIsDark } from './lib/theme';
import './theme-toggle.css';

/** Switches between light and dark, for the whole site. The settings also offer to follow the system. */
export function ThemeToggle() {
  const { t } = useI18n();
  const dark = useIsDark();
  const label = t(dark ? 'common.toLight' : 'common.toDark');
  return (
    <button type="button" className="theme-toggle" aria-label={label} title={label} onClick={toggleTheme}>
      {dark ? <Sun size={17} aria-hidden /> : <Moon size={17} aria-hidden />}
    </button>
  );
}
