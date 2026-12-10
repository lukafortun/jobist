import { deriveApplicationKeys, type ApplicationKeys } from '@jobist/crypto';
import { useEffect, useState } from 'react';
import logoMark from '../assets/logo-mark.svg';
import { useI18n } from '../i18n';
import { LanguageSelect } from '../LanguageSelect';
import { loadApplications, type ApplicationRow } from '../lib/applications';
import type { Session } from '../lib/auth';
import { describeError } from '../lib/errors';
import { clearSession } from '../lib/vault';
import { ApplicationsPage } from './ApplicationsPage';
import './vault.css';

const SECTIONS = ['applications', 'saved', 'stats', 'settings'] as const;
type Section = (typeof SECTIONS)[number];

/**
 * The unlocked vault: sidebar (sections, vault status, language) and the current section. Applications are fetched and
 * decrypted once here, and shared by the sections.
 */
export function Vault({ session, onLogOut }: { session: Session; onLogOut: () => void }) {
  const { t } = useI18n();
  const [section, setSection] = useState<Section>('applications');
  const [keys, setKeys] = useState<ApplicationKeys | null>(null);
  const [rows, setRows] = useState<ApplicationRow[] | null>(null);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);

  useEffect(() => {
    // Ignores the result if the session changed (or the vault was closed) in the meantime.
    const controller = new AbortController();
    void (async () => {
      try {
        const derived = await deriveApplicationKeys(session.dek);
        const loaded = await loadApplications(derived);
        if (controller.signal.aborted) return;
        setKeys(derived);
        setRows(loaded);
      } catch (e) {
        if (!controller.signal.aborted) setFailure({ error: e });
      }
    })();
    return () => {
      controller.abort();
    };
  }, [session]);

  const lock = () => {
    session.dek.fill(0);
    clearSession();
  };

  const content = () => {
    if (failure) {
      return (
        <p role="alert" className="alert">
          {describeError(t, failure.error)}
        </p>
      );
    }
    if (!keys || !rows) {
      return (
        <p className="vault-loading">
          <span className="spinner" aria-hidden="true" />
          {t('applications.loading')}
        </p>
      );
    }
    if (section === 'applications' || section === 'saved') {
      return (
        <ApplicationsPage
          key={section}
          scope={section === 'saved' ? 'saved' : 'tracked'}
          session={session}
          keys={keys}
          rows={rows}
          onSaved={(row) => {
            const exists = rows.some(({ application }) => application.id === row.application.id);
            setRows(exists ? rows.map((r) => (r.application.id === row.application.id ? row : r)) : [row, ...rows]);
          }}
          onDeleted={(id) => {
            setRows(rows.filter(({ application }) => application.id !== id));
          }}
        />
      );
    }
    return (
      <>
        <h1 className="vault-title">{t(`vault.nav.${section}`)}</h1>
        <p className="vault-subtitle">{t('vault.comingSoon')}</p>
      </>
    );
  };

  return (
    <div className="theme vault">
      <aside className="vault-sidebar">
        <a href="/" className="logo">
          <img src={logoMark} alt="" width={36} height={36} />
          {t('common.appName')}
        </a>
        <nav aria-label={t('vault.nav.label')}>
          <ul className="vault-nav">
            {SECTIONS.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  aria-current={section === name ? 'page' : undefined}
                  onClick={() => {
                    setSection(name);
                  }}
                >
                  {t(`vault.nav.${name}`)}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <section className="vault-status" aria-labelledby="vault-status-title">
          <h2 id="vault-status-title">{t('vault.status.title')}</h2>
          <p>{t('vault.status.text')}</p>
          <p className="vault-status-email">{session.email}</p>
          <div className="vault-status-actions">
            <button type="button" className="vault-status-lock" onClick={lock}>
              {t('vault.lock')}
            </button>
            <button type="button" className="vault-status-logout" onClick={onLogOut}>
              {t('vault.logOut')}
            </button>
          </div>
        </section>
        <div className="vault-language">
          <LanguageSelect align="start" />
        </div>
      </aside>
      <main className="vault-main">{content()}</main>
    </div>
  );
}
