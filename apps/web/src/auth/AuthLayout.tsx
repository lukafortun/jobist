import type { ReactNode } from 'react';
import logoMark from '../assets/logo-mark.svg';
import { useI18n } from '../i18n';
import { LanguageSelect } from '../LanguageSelect';
import { ThemeToggle } from '../ThemeToggle';
import './auth.css';

/** Page of the authentication screens: logo, theme and language on top, the screen's card centered below. */
export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="theme auth">
      <header className="auth-header">
        <a href="/" className="logo">
          <img src={logoMark} alt="" width={36} height={36} />
          {t('common.appName')}
        </a>
        <div className="header-end">
          <ThemeToggle />
          <LanguageSelect />
        </div>
      </header>
      <main className="auth-main">
        <div className="auth-card">{children}</div>
      </main>
    </div>
  );
}
