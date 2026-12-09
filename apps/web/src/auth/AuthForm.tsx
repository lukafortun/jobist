import { useId, useState, type SubmitEvent } from 'react';
import { useI18n } from '../i18n';
import { login, register, type RegisterResult, type Session } from '../lib/auth';
import { describeError } from '../lib/errors';
import { nextFrame } from '../lib/frame';
import { PasswordInput } from './PasswordInput';

const MIN_PASSWORD_LENGTH = 12;

type AuthFormProps =
  | { mode: 'login'; onDone: (session: Session) => void; onSwitch: () => void }
  | { mode: 'register'; onRegistered: (result: RegisterResult, email: string) => void; onSwitch: () => void };

/** Log in or sign up: email and password, plus a confirmation when signing up. */
export function AuthForm(props: AuthFormProps) {
  const { t } = useI18n();
  const ids = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isRegister = props.mode === 'register';
  const texts = isRegister ? 'auth.register' : 'auth.login';

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (isRegister && password !== confirm) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    setBusy(true);
    try {
      await nextFrame();
      if (props.mode === 'register') props.onRegistered(await register(email, password), email);
      else props.onDone(await login(email, password));
    } catch (e) {
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={(e) => void submit(e)}>
      <div className="auth-heading">
        <h1>{t(`${texts}.title`)}</h1>
        <p className="auth-text">{t(`${texts}.subtitle`)}</p>
      </div>
      <div className="auth-field">
        <label htmlFor={`${ids}-email`}>{t('auth.email')}</label>
        <input
          id={`${ids}-email`}
          className="auth-input"
          type="email"
          required
          autoComplete="email"
          autoFocus
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
          }}
        />
      </div>
      <div className="auth-field">
        <label htmlFor={`${ids}-password`}>{t('auth.password')}</label>
        <PasswordInput
          id={`${ids}-password`}
          required
          minLength={isRegister ? MIN_PASSWORD_LENGTH : undefined}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          aria-describedby={isRegister ? `${ids}-hint` : undefined}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
        />
        {isRegister && (
          <p id={`${ids}-hint`} className="auth-hint">
            {t('auth.passwordHint', { min: MIN_PASSWORD_LENGTH })}
          </p>
        )}
      </div>
      {isRegister && (
        <div className="auth-field">
          <label htmlFor={`${ids}-confirm`}>{t('auth.confirmPassword')}</label>
          <PasswordInput
            id={`${ids}-confirm`}
            required
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
            }}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="auth-alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn auth-submit" disabled={busy}>
        {busy && <span className="spinner" aria-hidden="true" />}
        {busy ? t('auth.deriving') : t(`${texts}.submit`)}
      </button>
      <p className="auth-switch">
        {t(`${texts}.prompt`)}{' '}
        <button type="button" className="auth-link" onClick={props.onSwitch} disabled={busy}>
          {t(`${texts}.switch`)}
        </button>
      </p>
    </form>
  );
}
