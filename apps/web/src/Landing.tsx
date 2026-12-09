import '@fontsource-variable/inter';
import '@fontsource/roboto-mono/400.css';
import logoMark from './assets/logo-mark.svg';
import { useI18n } from './i18n';
import { LanguageSelect } from './LanguageSelect';
import { VAULT_PATH } from './lib/routes';
import './landing.css';

const REPO_URL = 'https://github.com/lukafortun/jobist';

/** Store page of the browser extension. null until it is published: the buttons then point to its description. */
const EXTENSION_URL = null as string | null;
const extensionHref = EXTENSION_URL ?? '#extension';

const FEATURES = [
  { key: 'list', id: undefined },
  { key: 'anySite', id: 'extension' },
  { key: 'secure', id: undefined },
] as const;

const INSTALL = [
  `git clone ${REPO_URL}`,
  'cd jobist/deploy/compose && cp .env.example .env',
  'docker compose up -d',
];

export function Landing() {
  const { t } = useI18n();
  return (
    <div className="landing">
      <header className="lp-nav">
        <a href="/" className="lp-logo">
          <img src={logoMark} alt="" width={36} height={36} />
          {t('common.appName')}
        </a>
        <nav className="lp-links" aria-label={t('landing.nav.label')}>
          <a href="#fonctionnalites">{t('landing.nav.features')}</a>
          <a href="#auto-hebergement">{t('landing.nav.selfHosting')}</a>
          <a href={extensionHref}>{t('landing.nav.extension')}</a>
        </nav>
        <a href={VAULT_PATH} className="lp-button">
          {t('landing.openVault')}
        </a>
      </header>

      <main>
        <section className="lp-hero">
          <h1>{t('landing.hero.title')}</h1>
          <p className="lp-lead">{t('landing.hero.lead')}</p>
          <div className="lp-cta">
            <a href={VAULT_PATH} className="lp-button">
              {t('landing.openVault')}
            </a>
            <a href={extensionHref} className="lp-button lp-button-secondary">
              {t('landing.getExtension')}
            </a>
          </div>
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
            </pre>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <span>{t('landing.footer.tagline')}</span>
        <div className="lp-footer-end">
          <span>
            <a href={REPO_URL}>{t('landing.footer.github')}</a> ·{' '}
            <a href={`${REPO_URL}#readme`}>{t('landing.footer.docs')}</a>
          </span>
          <LanguageSelect />
        </div>
      </footer>
    </div>
  );
}
