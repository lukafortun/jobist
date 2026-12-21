import { useId, useState, type SubmitEvent } from 'react';
import { richText, useI18n } from '../i18n';
import { forgotPassword } from '../lib/auth';
import { describeError } from '../lib/errors';

/**
 * Asks for an email that explains how to choose a new password. Never says whether the account exists. On a server
 * that sends no email, goes straight to the next step (`onRecover`).
 */
export function ForgotPasswordForm({
  email: initialEmail,
  onRecover,
  onBack,
}: {
  email: string;
  onRecover: (email: string) => void;
  onBack: () => void;
}) {
  const { t, locale } = useI18n();
  const id = useId();
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { emailEnabled } = await forgotPassword(email.trim(), locale);
      if (emailEnabled) setSent(true);
      else onRecover(email.trim());
    } catch (e) {
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  const back = (
    <p className="auth-switch">
      <button type="button" className="link-button" onClick={onBack}>
        {t('auth.backToLogin')}
      </button>
    </p>
  );

  if (sent) {
    return (
      <div className="auth-form">
        <div className="auth-heading" role="status">
          <h1>{t('auth.forgot.sentTitle')}</h1>
          <p className="auth-text">{richText(t('auth.forgot.sentText'), { email: <strong>{email.trim()}</strong> })}</p>
          <p className="auth-text">{t('auth.forgot.needKey')}</p>
        </div>
        {back}
      </div>
    );
  }

  return (
    <form className="auth-form" onSubmit={(e) => void submit(e)}>
      <div className="auth-heading">
        <h1>{t('auth.forgot.title')}</h1>
        <p className="auth-text">{t('auth.forgot.text')}</p>
        <p className="auth-text">{t('auth.forgot.needKey')}</p>
      </div>
      <div className="field">
        <label htmlFor={id}>{t('auth.email')}</label>
        <input
          id={id}
          className="input"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          autoFocus
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
          }}
        />
      </div>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn auth-submit" disabled={busy}>
        {busy && <span className="spinner" aria-hidden="true" />}
        {t('auth.forgot.submit')}
      </button>
      {back}
    </form>
  );
}
