import { useId, useState, type SubmitEvent } from 'react';
import { useI18n } from '../i18n';
import { unlock, type Me, type Session } from '../lib/auth';
import { describeError } from '../lib/errors';
import { nextFrame } from '../lib/frame';
import { PasswordInput } from './PasswordInput';

/** The server session is still valid but the data is locked: asks only for the password. */
export function UnlockForm({
  me,
  onUnlocked,
  onForgot,
  onLogOut,
}: {
  me: Me;
  onUnlocked: (session: Session) => void;
  onForgot: () => void;
  onLogOut: () => void;
}) {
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
      onUnlocked(await unlock(me, password));
    } catch (e) {
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={(e) => void submit(e)}>
      <div className="auth-heading">
        <h1>{t('auth.unlock.title')}</h1>
        <p className="auth-text">{t('auth.unlock.text', { email: me.email })}</p>
      </div>
      <div className="field">
        <label htmlFor={id}>{t('auth.password')}</label>
        <PasswordInput
          id={id}
          required
          autoFocus
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
        />
        <button type="button" className="link-button auth-forgot" onClick={onForgot} disabled={busy}>
          {t('auth.forgot.link')}
        </button>
      </div>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn auth-submit" disabled={busy}>
        {busy && <span className="spinner" aria-hidden="true" />}
        {busy ? t('auth.deriving') : t('auth.unlock.submit')}
      </button>
      <p className="auth-switch">
        {t('auth.unlock.notYou')}{' '}
        <button type="button" className="link-button" onClick={onLogOut} disabled={busy}>
          {t('vault.logOut')}
        </button>
      </p>
    </form>
  );
}
