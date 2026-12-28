import { useEffect, useState } from 'react';
import logoMark from './assets/logo-mark.svg';
import { useI18n, type TranslationKey } from './i18n';
import { LanguageSelect } from './LanguageSelect';
import { api } from './lib/api';
import { VAULT_PATH } from './lib/routes';
import { ThemeToggle } from './ThemeToggle';
import './landing.css';
import './privacy.css';

/** The sections of the policy, each a title and paragraphs, in order. The texts are in the locales (privacy.*). */
const SECTIONS: { title: TranslationKey; items: TranslationKey[]; list?: boolean }[] = [
  {
    title: 'privacy.readable.title',
    items: ['privacy.readable.email', 'privacy.readable.keys', 'privacy.readable.sessions', 'privacy.readable.dates'],
    list: true,
  },
  { title: 'privacy.unreadable.title', items: ['privacy.unreadable.content', 'privacy.unreadable.urlIndex'], list: true },
  { title: 'privacy.logs.title', items: ['privacy.logs.text'] },
  { title: 'privacy.extension.title', items: ['privacy.extension.reads', 'privacy.extension.sends'] },
  { title: 'privacy.browser.title', items: ['privacy.browser.text'] },
  {
    title: 'privacy.providers.title',
    items: ['privacy.providers.hetzner', 'privacy.providers.cloudflare', 'privacy.providers.mailjet'],
    list: true,
  },
  { title: 'privacy.rights.title', items: ['privacy.rights.settings', 'privacy.rights.lost'] },
];

/** The privacy policy, at /privacy: what the server can and cannot read. Linked from the site and the stores. */
export function Privacy() {
  const { t } = useI18n();
  // Where privacy requests go: set by each server (CONTACT_EMAIL), so the page fits whoever hosts it.
  const [contact, setContact] = useState<string | null>(null);
  useEffect(() => {
    api
      .get<{ contactEmail?: string | null }>('/config')
      .then(({ contactEmail }) => {
        setContact(contactEmail ?? null);
      })
      .catch(() => undefined);
  }, []);
  return (
    <div className="theme landing">
      <header className="lp-nav">
        <a href="/" className="logo">
          <img src={logoMark} alt="" width={36} height={36} />
          {t('common.appName')}
        </a>
        <div className="header-end">
          <ThemeToggle />
          <a href={VAULT_PATH} className="btn btn-secondary">
            {t('landing.logIn')}
          </a>
        </div>
      </header>

      <main className="privacy">
        <h1>{t('privacy.title')}</h1>
        <p className="privacy-updated">{t('privacy.updated')}</p>
        <p className="privacy-intro">{t('privacy.intro')}</p>
        {SECTIONS.map(({ title, items, list }) => (
          <section key={title}>
            <h2>{t(title)}</h2>
            <div className="privacy-body">
              {list ? (
                <ul>
                  {items.map((item) => (
                    <li key={item}>{t(item)}</li>
                  ))}
                </ul>
              ) : (
                items.map((item) => <p key={item}>{t(item)}</p>)
              )}
              {title === 'privacy.rights.title' && (
                <>
                  <p>
                    {t('privacy.rights.contact')}{' '}
                    {contact ? <a href={`mailto:${contact}`}>{contact}</a> : t('privacy.rights.noContact')}
                  </p>
                  <p>{t('privacy.rights.complaint')}</p>
                </>
              )}
            </div>
          </section>
        ))}
      </main>

      <footer className="lp-footer">
        <span>{t('landing.footer.tagline')}</span>
        <div className="lp-footer-end">
          <LanguageSelect />
        </div>
      </footer>
    </div>
  );
}
