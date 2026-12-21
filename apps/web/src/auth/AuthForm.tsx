import { useId, useState, type SubmitEvent } from 'react';
import { useI18n, type TranslationKey } from '../i18n';
import { login, register, type RegisterResult, type Session } from '../lib/auth';
import { describeError } from '../lib/errors';
import { nextFrame } from '../lib/frame';
import { emailProblem, type EmailProblem } from '../lib/validation';
import { NewPasswordFields } from './NewPasswordFields';
import { PasswordInput } from './PasswordInput';
import { useNewPassword } from './useNewPassword';

type AuthFormProps =
  | { mode: 'login'; onDone: (session: Session) => void; onSwitch: () => void; onForgot: (email: string) => void }
  | { mode: 'register'; onRegistered: (result: RegisterResult, email: string) => void; onSwitch: () => void };

const EMAIL_MESSAGES: Record<EmailProblem, TranslationKey> = {
  required: 'auth.validation.emailRequired',
  invalid: 'auth.validation.emailInvalid',
  tooLong: 'auth.validation.emailTooLong',
};

/**
 * Log in or sign up: email and password, plus a confirmation when signing up.
 *
 * Signing up checks the fields live: the email once the user has left the field (then on every keystroke, until it is
 * fixed), the password against a checklist that fills in as they type, and the confirmation as soon as it can no
 * longer become a match. Submitting with a problem shows every message and focuses the first wrong field.
 */
export function AuthForm(props: AuthFormProps) {
  const { t, locale } = useI18n();
  const ids = useId();
  const [email, setEmail] = useState('');
  /** Also holds the password of the login form, without its checks. */
  const newPassword = useNewPassword();
  const { password } = newPassword;
  const [showEmail, setShowEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isRegister = props.mode === 'register';
  const texts = isRegister ? 'auth.register' : 'auth.login';

  // Sign-up check (unused when logging in).
  const emailIssue = emailProblem(email);
  const showEmailIssue = emailIssue !== null && showEmail;

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (isRegister) {
      setShowEmail(true);
      if (emailIssue) document.getElementById(`${ids}-email`)?.focus();
      if (!newPassword.check({ focus: !emailIssue }) || emailIssue) return;
    }
    setBusy(true);
    try {
      await nextFrame();
      if (props.mode === 'register') props.onRegistered(await register(email.trim(), password, locale), email.trim());
      else props.onDone(await login(email, password));
    } catch (e) {
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  return (
    <form className="auth-form" noValidate={isRegister} onSubmit={(e) => void submit(e)}>
      <div className="auth-heading">
        <h1>{t(`${texts}.title`)}</h1>
        <p className="auth-text">{t(`${texts}.subtitle`)}</p>
      </div>

      <div className="field">
        <label htmlFor={`${ids}-email`}>{t('auth.email')}</label>
        <input
          id={`${ids}-email`}
          className="input"
          type="email"
          required
          autoComplete="email"
          autoFocus
          value={email}
          aria-invalid={isRegister && showEmailIssue}
          aria-describedby={isRegister ? `${ids}-email-message` : undefined}
          onChange={(e) => {
            setEmail(e.target.value);
          }}
          onBlur={() => {
            setShowEmail(true);
          }}
        />
        {isRegister && (
          <p id={`${ids}-email-message`} className="field-message" data-tone="error" aria-live="polite">
            {showEmailIssue && t(EMAIL_MESSAGES[emailIssue])}
          </p>
        )}
      </div>

      {props.mode === 'register' ? (
        <NewPasswordFields label={t('auth.password')} value={newPassword} />
      ) : (
        <div className="field">
          <label htmlFor={`${ids}-password`}>{t('auth.password')}</label>
          <PasswordInput
            id={`${ids}-password`}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              newPassword.setPassword(e.target.value);
            }}
          />
          <button
            type="button"
            className="link-button auth-forgot"
            disabled={busy}
            onClick={() => {
              props.onForgot(email.trim());
            }}
          >
            {t('auth.forgot.link')}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn auth-submit" disabled={busy}>
        {busy && <span className="spinner" aria-hidden="true" />}
        {busy ? t('auth.deriving') : t(`${texts}.submit`)}
      </button>
      <p className="auth-switch">
        {t(`${texts}.prompt`)}{' '}
        <button type="button" className="link-button" onClick={props.onSwitch} disabled={busy}>
          {t(`${texts}.switch`)}
        </button>
      </p>
    </form>
  );
}
