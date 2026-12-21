import { useId, useState, type SubmitEvent } from 'react';
import { useI18n } from '../i18n';
import { parseRecoveryKey, recover } from '../lib/auth';
import { describeError } from '../lib/errors';
import { nextFrame } from '../lib/frame';
import { NewPasswordFields } from './NewPasswordFields';
import { useNewPassword } from './useNewPassword';

/** Chooses a new password with the recovery key. The link of the "forgotten password" email leads here. */
export function RecoverForm({
  email: initialEmail,
  onRecovered,
  onBack,
}: {
  email: string;
  /** Gets the new recovery key, which replaces the one used. */
  onRecovered: (recoveryKey: string) => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [email, setEmail] = useState(initialEmail);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [keyProblem, setKeyProblem] = useState(false);
  const newPassword = useNewPassword();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const key = parseRecoveryKey(recoveryKey);
    setKeyProblem(key === null);
    if (key === null) document.getElementById(`${id}-key`)?.focus();
    if (!newPassword.check({ focus: key !== null }) || key === null) return;
    setBusy(true);
    try {
      await nextFrame();
      const result = await recover(email.trim(), key, newPassword.password);
      onRecovered(result.recoveryKey);
    } catch (e) {
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={(e) => void submit(e)}>
      <div className="auth-heading">
        <h1>{t('auth.recover.title')}</h1>
        <p className="auth-text">{t('auth.recover.text')}</p>
      </div>
      <div className="field">
        <label htmlFor={`${id}-email`}>{t('auth.email')}</label>
        <input
          id={`${id}-email`}
          className="input"
          type="email"
          required
          maxLength={254}
          autoComplete="username"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
          }}
        />
      </div>
      <div className="field">
        <label htmlFor={`${id}-key`}>{t('auth.recoveryKey.label')}</label>
        <textarea
          id={`${id}-key`}
          className="input auth-key-input"
          rows={3}
          required
          autoFocus
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="ab12-cd34-…"
          value={recoveryKey}
          aria-invalid={keyProblem}
          aria-describedby={`${id}-key-message`}
          onChange={(e) => {
            setRecoveryKey(e.target.value);
            setKeyProblem(false);
          }}
        />
        <p id={`${id}-key-message`} className="field-message" data-tone="error" aria-live="polite">
          {keyProblem && t('auth.recover.malformedKey')}
        </p>
      </div>
      <NewPasswordFields label={t('auth.newPassword')} value={newPassword} />
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn auth-submit" disabled={busy}>
        {busy && <span className="spinner" aria-hidden="true" />}
        {t(busy ? 'auth.deriving' : 'auth.recover.submit')}
      </button>
      <p className="auth-switch">
        <button type="button" className="link-button" onClick={onBack} disabled={busy}>
          {t('auth.backToLogin')}
        </button>
      </p>
    </form>
  );
}
