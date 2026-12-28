import logoMark from './assets/logo-mark.svg';
import { useI18n } from './i18n';
import { ThemeToggle } from './ThemeToggle';
import './landing.css';

/** Any address that is no page of the site. nginx sends it with a 404 status. */
export function NotFound() {
  const { t } = useI18n();
  return (
    <div className="theme landing not-found">
      <header className="lp-nav">
        <a href="/" className="logo">
          <img src={logoMark} alt="" width={36} height={36} />
          {t('common.appName')}
        </a>
        <ThemeToggle />
      </header>
      <main>
        <h1>{t('notFound.title')}</h1>
        <p>{t('notFound.text')}</p>
        <a href="/" className="btn">
          {t('notFound.home')}
        </a>
      </main>
    </div>
  );
}
