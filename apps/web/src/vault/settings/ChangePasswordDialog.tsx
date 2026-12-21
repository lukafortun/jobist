import { useId, useState, type SubmitEvent } from 'react';
import { NewPasswordFields } from '../../auth/NewPasswordFields';
import { PasswordInput } from '../../auth/PasswordInput';
import { useNewPassword } from '../../auth/useNewPassword';
import { useI18n } from '../../i18n';
import { changePassword } from '../../lib/auth';
import { describeError } from '../../lib/errors';
import { nextFrame } from '../../lib/frame';
import { Modal } from '../Modal';

/** Changes the password: the current one, then the new one twice. */
export function ChangePasswordDialog({ onChanged, onClose }: { onChanged: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const [current, setCurrent] = useState('');
  const newPassword = useNewPassword();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!newPassword.check()) return;
    if (newPassword.password === current) {
      setError(t('settings.password.same'));
      return;
    }
    setBusy(true);
    try {
      await nextFrame();
      await changePassword(current, newPassword.password);
      onChanged();
    } catch (e) {
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  return (
    <Modal title={t('settings.password.title')} busy={busy} onClose={onClose}>
      <form className="modal-form" onSubmit={(e) => void submit(e)}>
        <p>{t('settings.password.text')}</p>
        <div className="field">
          <label htmlFor={id}>{t('settings.password.current')}</label>
          <PasswordInput
            id={id}
            data-autofocus
            required
            autoComplete="current-password"
            value={current}
            onChange={(e) => {
              setCurrent(e.target.value);
            }}
          />
        </div>
        <NewPasswordFields label={t('auth.newPassword')} value={newPassword} />
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            {t('applications.form.cancel')}
          </button>
          <button type="submit" className="btn" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            {t(busy ? 'auth.deriving' : 'settings.password.confirm')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
