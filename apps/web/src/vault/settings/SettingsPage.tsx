import { useState, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { LanguageSelect } from '../../LanguageSelect';
import type { ApplicationRow } from '../../lib/applications';
import { AUTO_LOCK_DELAYS, getAutoLock, setAutoLock, type AutoLockDelay } from '../../lib/auto-lock';
import { getTheme, setTheme, THEMES } from '../../lib/theme';
import { Listbox } from '../../Listbox';
import { ChangePasswordDialog } from './ChangePasswordDialog';
import { toCsv } from './csv';
import { DeleteAccountDialog } from './DeleteAccountDialog';
import { ImportRow, type ImportAccess } from './ImportRow';
import { Row } from './Row';
import './settings.css';

/** Settings: the account, this browser's preferences, the export and import of the data, and deleting the account. */
export function SettingsPage({
  email,
  rows,
  importAccess,
  onLock,
  onLogOut,
}: {
  email: string;
  /** The applications to export; null while they load, or if they could not be. The rest works without them. */
  rows: ApplicationRow[] | null;
  /** To import applications; null until they are loaded, since those already there are left out. */
  importAccess: ImportAccess | null;
  /** Locks the vault; also the way out once the account is deleted. */
  onLock: () => void;
  onLogOut: () => void;
}) {
  const { t } = useI18n();
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState<'unchanged' | 'changing' | 'changed'>('unchanged');
  return (
    <>
      <h1 className="vault-title">{t('vault.nav.settings')}</h1>
      <div className="settings">
        <Section title={t('settings.account')}>
          <Row label={email} hint={t('vault.status.text')}>
            <button type="button" className="btn btn-secondary" onClick={onLock}>
              {t('vault.lock')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={onLogOut}>
              {t('vault.logOut')}
            </button>
          </Row>
          <Row label={t('auth.password')} hint={t('settings.password.hint')}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setPassword('changing');
              }}
            >
              {t('settings.password.open')}
            </button>
          </Row>
          <p role="status" className="field-message" data-tone="success">
            {password === 'changed' && t('settings.password.done')}
          </p>
        </Section>

        <Section title={t('settings.preferences')}>
          <Row label={t('common.language')}>
            <LanguageSelect />
          </Row>
          <Row label={t('settings.theme.label')}>
            <ThemeSelect />
          </Row>
          <Row label={t('settings.autoLock.label')} hint={t('settings.autoLock.hint')}>
            <AutoLockSelect />
          </Row>
        </Section>

        <Section title={t('settings.data')}>
          <ExportRow rows={rows} />
          <ImportRow rows={rows} access={importAccess} />
        </Section>

        <Section title={t('settings.delete.title')}>
          <Row label={t('settings.delete.label')} hint={t('settings.delete.hint')}>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setDeleting(true);
              }}
            >
              {t('settings.delete.open')}
            </button>
          </Row>
        </Section>
      </div>
      {password === 'changing' && (
        <ChangePasswordDialog
          onChanged={() => {
            setPassword('changed');
          }}
          onClose={() => {
            setPassword('unchanged');
          }}
        />
      )}
      {deleting && (
        <DeleteAccountDialog
          email={email}
          onDeleted={onLock}
          onClose={() => {
            setDeleting(false);
          }}
        />
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="settings-card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function ThemeSelect() {
  const { t } = useI18n();
  const [theme, setChosen] = useState(getTheme);
  return (
    <Listbox
      value={theme}
      options={THEMES}
      onChange={(next) => {
        setTheme(next);
        setChosen(next);
      }}
      label={t('settings.theme.label')}
      renderValue={(value) => t(`settings.theme.${value}`)}
      renderOption={(value) => t(`settings.theme.${value}`)}
      align="end"
      triggerClassName="language-select-trigger"
    />
  );
}

function AutoLockSelect() {
  const { t } = useI18n();
  const [delay, setDelay] = useState(getAutoLock);
  const name = (value: string) => {
    const minutes = Number(value);
    return minutes < 60 ? t('settings.minutes', { count: minutes }) : t('settings.hours', { count: minutes / 60 });
  };
  return (
    <Listbox
      value={String(delay)}
      options={AUTO_LOCK_DELAYS.map(String)}
      onChange={(value) => {
        const next = Number(value) as AutoLockDelay;
        setAutoLock(next);
        setDelay(next);
      }}
      label={t('settings.autoLock.label')}
      renderValue={name}
      renderOption={name}
      align="end"
      triggerClassName="language-select-trigger"
    />
  );
}

function ExportRow({ rows }: { rows: ApplicationRow[] | null }) {
  const { t, locale } = useI18n();
  const contents = (rows ?? []).flatMap(({ content }) => (content ? [content] : []));
  const unreadable = (rows ?? []).length - contents.length;

  const download = () => {
    const csv = toCsv(contents, {
      separator: locale === 'fr' ? ';' : ',',
      label: (column) => t(`applications.form.${column}`),
      status: ({ status }) => t(`applications.status.${status}`),
    });
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    // Swedish dates are written YYYY-MM-DD: today's, in the user's time zone.
    link.download = `jobist-${new Intl.DateTimeFormat('sv').format(new Date())}.csv`;
    link.click();
    // After the download has started.
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  };

  return (
    <>
      <Row label={t('settings.export.label')} hint={t('settings.export.hint')}>
        <button type="button" className="btn btn-secondary" onClick={download} disabled={contents.length === 0}>
          {t('settings.export.download', { count: contents.length })}
        </button>
      </Row>
      {unreadable > 0 && <p className="settings-hint">{t('settings.export.unreadable', { count: unreadable })}</p>}
    </>
  );
}
