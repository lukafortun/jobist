import { deriveApplicationKeys, type ApplicationKeys } from '@jobist/crypto';
import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { loadApplications, type ApplicationRow } from '../lib/applications';
import type { Session } from '../lib/auth';
import { describeError } from '../lib/errors';
import { clearSession } from '../lib/vault';
import { ApplicationsPage } from './ApplicationsPage';
import type { VaultAccess } from './OpenApplication';
import { useVaultSection, type Section } from './sections';
import { SettingsPage } from './settings/SettingsPage';
import { Sidebar } from './Sidebar';
import { StatsPage } from './stats/StatsPage';
import './vault.css';

/**
 * The unlocked vault: the sidebar and the current section, which follows the address (/app/saved…). Applications are
 * fetched and decrypted once here, and shared by the sections.
 */
export function Vault({ session, onLogOut }: { session: Session; onLogOut: () => void }) {
  const { t } = useI18n();
  const [section, navigate] = useVaultSection();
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

  // The browser tab tells which section is open.
  useEffect(() => {
    const previous = document.title;
    document.title = `${t(`vault.nav.${section}`)} · ${t('common.appName')}`;
    return () => {
      document.title = previous;
    };
  }, [section, t]);

  // Each section starts at its top, as a new page would; so does the current one when picked again.
  const openSection = (next: Section) => {
    navigate(next);
    document.documentElement.scrollTop = 0;
  };

  const lock = () => {
    session.dek.fill(0);
    clearSession();
  };

  const content = () => {
    // Before anything else: logging out or deleting the account must not depend on the applications loading.
    if (section === 'settings') {
      return (
        <SettingsPage
          email={session.email}
          rows={rows}
          importAccess={
            keys && {
              session,
              keys,
              // From the current rows: they arrive one after the other, between two renders.
              onImported: (row) => {
                setRows((current) => [row, ...(current ?? [])]);
              },
            }
          }
          onLock={lock}
          onLogOut={onLogOut}
        />
      );
    }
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
    const access: VaultAccess = {
      session,
      keys,
      rows,
      onSaved: (row) => {
        const exists = rows.some(({ application }) => application.id === row.application.id);
        setRows(exists ? rows.map((r) => (r.application.id === row.application.id ? row : r)) : [row, ...rows]);
      },
      onDeleted: (id) => {
        setRows(rows.filter(({ application }) => application.id !== id));
      },
    };
    if (section === 'applications' || section === 'saved') {
      return <ApplicationsPage key={section} scope={section === 'saved' ? 'saved' : 'tracked'} {...access} />;
    }
    return <StatsPage access={access} />;
  };

  return (
    <div className="theme vault">
      <Sidebar section={section} onNavigate={openSection} email={session.email} onLock={lock} onLogOut={onLogOut} />
      <main className="vault-main">{content()}</main>
    </div>
  );
}
