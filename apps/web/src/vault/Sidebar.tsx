import { Lock } from 'lucide-react';
import type { MouseEvent } from 'react';
import logoMark from '../assets/logo-mark.svg';
import { useI18n } from '../i18n';
import { LanguageSelect } from '../LanguageSelect';
import { ThemeToggle } from '../ThemeToggle';
import { SectionIcon } from './SectionIcon';
import { SECTIONS, sectionPath, type Section } from './sections';

/** A plain click; with a modifier or another button, the browser opens the link elsewhere (new tab, window…). */
const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * Sidebar of the vault: logo, the sections (real links, one address each), the vault status with lock and log out,
 * the language and the theme.
 *
 * On a small screen (vault.css), the sections become a bar at the bottom, in reach of the thumb, with an icon and a
 * short name each. Only the logo and "lock" stay on top: the rest is in the settings.
 */
export function Sidebar({
  section,
  onNavigate,
  email,
  onLock,
  onLogOut,
}: {
  section: Section;
  onNavigate: (section: Section) => void;
  email: string;
  onLock: () => void;
  onLogOut: () => void;
}) {
  const { t } = useI18n();
  return (
    <aside className="vault-sidebar">
      <a href="/" className="logo">
        <img src={logoMark} alt="" width={36} height={36} />
        {t('common.appName')}
      </a>
      <nav aria-label={t('vault.nav.label')}>
        <ul className="vault-nav">
          {SECTIONS.map((name) => (
            <li key={name}>
              <a
                href={sectionPath(name)}
                aria-label={t(`vault.nav.${name}`)}
                aria-current={section === name ? 'page' : undefined}
                onClick={(event) => {
                  // In place, without reloading the page (which would lock the vault); other clicks open a new tab.
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  onNavigate(name);
                }}
              >
                <SectionIcon section={name} />
                <span className="vault-nav-name">{t(`vault.nav.${name}`)}</span>
                <span className="vault-nav-short">{t(`vault.nav.short.${name}`)}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <section className="vault-status" aria-labelledby="vault-status-title">
        <h2 id="vault-status-title">{t('vault.status.title')}</h2>
        <p>{t('vault.status.text')}</p>
        <p className="vault-status-email">{email}</p>
        <div className="vault-status-actions">
          <button type="button" className="vault-status-lock" onClick={onLock}>
            <Lock className="vault-lock-icon" />
            {t('vault.lock')}
          </button>
          <button type="button" className="vault-status-logout" onClick={onLogOut}>
            {t('vault.logOut')}
          </button>
        </div>
      </section>
      <div className="vault-language">
        <LanguageSelect align="start" />
        <ThemeToggle />
      </div>
    </aside>
  );
}
