import { useId, useState, type SubmitEvent } from 'react';
import { PasswordInput } from '../../auth/PasswordInput';
import { useI18n } from '../../i18n';
import { deleteAccount } from '../../lib/auth';
import { describeError } from '../../lib/errors';
import { nextFrame } from '../../lib/frame';
import { Modal } from '../Modal';

/** Last step before deleting the account: what is lost, and the password again. */
export function DeleteAccountDialog({ email, onDeleted, onClose }: { email: string; onDeleted: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await nextFrame();
      await deleteAccount(email, password);
      onDeleted();
    } catch (e) {
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  return (
    <Modal title={t('settings.delete.confirmTitle')} busy={busy} onClose={onClose}>
      <form className="modal-form" onSubmit={(e) => void submit(e)}>
        <p>{t('settings.delete.confirmText', { email })}</p>
        <div className="field">
          <label htmlFor={id}>{t('auth.password')}</label>
          <PasswordInput
            id={id}
            data-autofocus
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
            }}
          />
        </div>
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            {t('applications.form.cancel')}
          </button>
          <button type="submit" className="btn btn-danger" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            {t(busy ? 'settings.delete.deleting' : 'settings.delete.confirm')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
