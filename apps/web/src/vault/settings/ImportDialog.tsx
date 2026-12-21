import { ApiError } from '@jobist/client';
import type { ApplicationKeys } from '@jobist/crypto';
import type { ApplicationContent } from '@jobist/shared';
import { useState } from 'react';
import { useI18n } from '../../i18n';
import { createApplication, type ApplicationRow } from '../../lib/applications';
import type { Session } from '../../lib/auth';
import { describeError } from '../../lib/errors';
import { Modal } from '../Modal';

/** What the import found in the file, compared with the vault. */
export interface ImportPlan {
  missing: ApplicationContent[];
  /** Applications of the file that are already in the vault. */
  known: number;
  invalidRows: number[];
}

/** The server counts requests per minute: a large file waits for the next one. */
const RETRY_DELAY_MS = 10_000;
const MAX_RETRIES = 8;

const patiently = async <T,>(request: () => Promise<T>): Promise<T> => {
  for (let retries = 0; ; retries++) {
    try {
      return await request();
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 429 || retries === MAX_RETRIES) throw e;
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
};

/** Shows what will be imported, then encrypts and sends the applications one by one. */
export function ImportDialog({
  plan,
  session,
  keys,
  onImported,
  onClose,
}: {
  plan: ImportPlan;
  session: Session;
  keys: ApplicationKeys;
  /** Called for each application, once saved. */
  onImported: (row: ApplicationRow) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  // Kept as it was at the start: the vault changes as the applications arrive.
  const [{ missing, known, invalidRows }] = useState(plan);
  const [saved, setSaved] = useState(0);
  const [state, setState] = useState<'ready' | 'busy' | 'done'>('ready');
  const [error, setError] = useState<string | null>(null);
  const total = missing.length;
  const busy = state === 'busy';

  const start = async () => {
    setError(null);
    setState('busy');
    try {
      // The export starts with the most recent: saved last, they stay on top. After a failure, goes on where it stopped.
      for (let i = saved; i < total; i++) {
        const content = missing[total - 1 - i];
        if (!content) break;
        onImported(await patiently(() => createApplication(session, keys, content)));
        setSaved(i + 1);
      }
      setState('done');
    } catch (e) {
      setError(describeError(t, e));
      setState('ready');
    }
  };

  return (
    <Modal title={t('settings.import.title')} busy={busy} onClose={onClose}>
      <div className="modal-form">
        {state === 'done' ? (
          <p role="status">{t('settings.import.done', { count: saved })}</p>
        ) : (
          <p>{t('settings.import.found', { count: total })}</p>
        )}
        {state !== 'done' && known > 0 && <p className="settings-hint">{t('settings.import.known', { count: known })}</p>}
        {invalidRows.length > 0 && (
          <p className="settings-hint">
            {t('settings.import.invalid', {
              count: invalidRows.length,
              rows: invalidRows.slice(0, 10).join(', ') + (invalidRows.length > 10 ? '…' : ''),
            })}
          </p>
        )}
        {(busy || (error !== null && saved > 0)) && (
          <div className="settings-progress">
            <progress max={total} value={saved} aria-label={t('settings.import.title')} />
            <span>
              {saved} / {total}
            </span>
          </div>
        )}
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          {state === 'done' || total === 0 ? (
            <button type="button" className="btn" onClick={onClose}>
              {t('applications.form.close')}
            </button>
          ) : (
            <>
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
                {t('applications.form.cancel')}
              </button>
              <button type="button" className="btn" onClick={() => void start()} disabled={busy}>
                {busy && <span className="spinner" aria-hidden="true" />}
                {t(busy ? 'settings.import.busy' : 'settings.import.confirm')}
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
