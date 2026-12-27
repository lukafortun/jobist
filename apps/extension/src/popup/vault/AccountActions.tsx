import { useI18n } from '../../i18n';
import { lock, logout } from '../../lib/vault';
import { Alert } from '../components/Alert';
import { Icon } from '../components/Icon';
import { useAction } from '../useAction';

/** Footer of the unlocked vault: open the web app, lock, log out. */
export function AccountActions({ serverUrl, onChange }: { serverUrl: string; onChange: () => Promise<void> }) {
  const { t } = useI18n();
  const { busy, error, run } = useAction(onChange);
  return (
    <>
      <Alert message={error} />
      <footer className="actions">
        <a className="btn-small" href={`${serverUrl}/app`} target="_blank" rel="noreferrer">
          {t('vault.open')}
          <Icon name="external" />
        </a>
        <button type="button" className="btn-small" disabled={busy} onClick={() => void run(lock)}>
          {t('common.lock')}
        </button>
        <button type="button" className="btn-small" disabled={busy} onClick={() => void run(logout)}>
          {t('common.logOut')}
        </button>
      </footer>
    </>
  );
}
