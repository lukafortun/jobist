import logoMark from './assets/logo-mark.svg';
import darkEn from './assets/vault-dark-en.webp';
import darkFr from './assets/vault-dark-fr.webp';
import lightEn from './assets/vault-light-en.webp';
import lightFr from './assets/vault-light-fr.webp';
import mobileDarkEn from './assets/vault-mobile-dark-en.webp';
import mobileDarkFr from './assets/vault-mobile-dark-fr.webp';
import mobileLightEn from './assets/vault-mobile-light-en.webp';
import mobileLightFr from './assets/vault-mobile-light-fr.webp';
import { useI18n, type Locale } from './i18n';
import { LanguageSelect } from './LanguageSelect';
import { PRIVACY_PATH, REGISTER_PATH, VAULT_PATH } from './lib/routes';
import { ThemeToggle } from './ThemeToggle';
import './landing.css';

const REPO_URL = 'https://github.com/lukafortun/jobist';

/** Store pages of the browser extension. Without a language in its address, Mozilla's picks the visitor's. */
const CHROME_STORE = {
  name: 'Chrome Web Store',
  url: 'https://chromewebstore.google.com/detail/jobist/bjehaphkkncoighgfaboganljdpedkig',
};
const FIREFOX_STORE = { name: 'Firefox Add-ons', url: 'https://addons.mozilla.org/firefox/addon/jobist/' };

/** The store of the visitor's browser. Edge, Brave, Opera and other Chromium browsers install from Chrome's. */
const visitorStore = () => (navigator.userAgent.includes('Firefox/') ? FIREFOX_STORE : CHROME_STORE);

const FEATURES = [
  { key: 'list', id: undefined },
  { key: 'anySite', id: 'extension' },
  { key: 'secure', id: undefined },
] as const;

/** The vault in each theme, on a computer and on a phone: landing.css shows the theme of the page. */
const SCREENSHOTS: Record<Locale, Record<'light' | 'dark', { desktop: string; mobile: string }>> = {
  en: { light: { desktop: lightEn, mobile: mobileLightEn }, dark: { desktop: darkEn, mobile: mobileDarkEn } },
  fr: { light: { desktop: lightFr, mobile: mobileLightFr }, dark: { desktop: darkFr, mobile: mobileDarkFr } },
};

const INSTALL = [
  `git clone ${REPO_URL}`,
  'cd jobist/deploy/compose && cp .env.example .env',
];
const START = 'docker compose up -d';

export function Landing() {
  const { t, locale } = useI18n();
  return (
    <div className="theme landing">
      <header className="lp-nav">
        <a href="/" className="logo">
          <img src={logoMark} alt="" width={36} height={36} />
          {t('common.appName')}
        </a>
        <nav className="lp-links" aria-label={t('landing.nav.label')}>
          <a href="#fonctionnalites">{t('landing.nav.features')}</a>
          <a href="#auto-hebergement">{t('landing.nav.selfHosting')}</a>
          <a href="#extension">{t('landing.nav.extension')}</a>
        </nav>
        <div className="header-end">
          <ThemeToggle />
          <a href={VAULT_PATH} className="btn btn-secondary">
            {t('landing.logIn')}
          </a>
        </div>
      </header>

      <main>
        <section className="lp-hero">
          <h1>{t('landing.hero.title')}</h1>
          <p className="lp-lead">{t('landing.hero.lead')}</p>
          <div className="lp-cta">
            <a href={REGISTER_PATH} className="btn">
              {t('landing.createAccount')}
            </a>
            <a href={visitorStore().url} className="btn btn-secondary">
              {t('landing.getExtension')}
            </a>
          </div>
          {/* Lazy, so that browsers do not download the one that is hidden. */}
          {(['light', 'dark'] as const).map((theme) => (
            <picture key={theme} className={`lp-screenshot lp-screenshot-${theme}`}>
              {/* Same width as in landing.css. */}
              <source media="(max-width: 640px)" srcSet={SCREENSHOTS[locale][theme].mobile} width={390} height={760} />
              <img src={SCREENSHOTS[locale][theme].desktop} alt={t('landing.screenshot')} width={1280} height={720} loading="lazy" />
            </picture>
          ))}
        </section>

        <section id="fonctionnalites" className="lp-features">
          <h2>{t('landing.features.title')}</h2>
          <div className="lp-cards">
            {FEATURES.map((feature, i) => (
              <article key={feature.key} id={feature.id} className="lp-card">
                <span className="lp-card-badge" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3>{t(`landing.features.${feature.key}.title`)}</h3>
                <p>{t(`landing.features.${feature.key}.text`)}</p>
                {feature.id === 'extension' && (
                  <div className="lp-stores">
                    {[CHROME_STORE, FIREFOX_STORE].map((store) => (
                      <a key={store.name} href={store.url}>
                        {store.name}
                      </a>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        <section id="auto-hebergement" className="lp-selfhost">
          <div className="lp-banner">
            <div className="lp-banner-text">
              <h2>{t('landing.selfHosting.title')}</h2>
              <p>{t('landing.selfHosting.text')}</p>
            </div>
            <pre className="lp-terminal" aria-label={t('landing.selfHosting.commands')}>
              {INSTALL.map((command) => (
                <code key={command}>$ {command}</code>
              ))}
              <code className="lp-comment"># {t('landing.selfHosting.fillEnv')}</code>
              <code>$ {START}</code>
            </pre>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <span>{t('landing.footer.tagline')}</span>
        <div className="lp-footer-end">
          <span>
            <a href={REPO_URL}>{t('landing.footer.github')}</a> ·{' '}
            <a href={`${REPO_URL}#readme`}>{t('landing.footer.docs')}</a> ·{' '}
            <a href={PRIVACY_PATH}>{t('landing.footer.privacy')}</a>
          </span>
          <LanguageSelect />
        </div>
      </footer>
    </div>
  );
}
