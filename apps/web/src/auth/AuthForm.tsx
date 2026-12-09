import { useId, useState, type SubmitEvent } from 'react';
import { useI18n, type TranslationKey } from '../i18n';
import { login, register, type RegisterResult, type Session } from '../lib/auth';
import { describeError } from '../lib/errors';
import { nextFrame } from '../lib/frame';
import {
  checkPassword,
  emailProblem,
  isPasswordValid,
  MIN_PASSWORD_LENGTH,
  passwordLength,
  type EmailProblem,
} from '../lib/validation';
import { PasswordInput } from './PasswordInput';

type AuthFormProps =
  | { mode: 'login'; onDone: (session: Session) => void; onSwitch: () => void }
  | { mode: 'register'; onRegistered: (result: RegisterResult, email: string) => void; onSwitch: () => void };

const EMAIL_MESSAGES: Record<EmailProblem, TranslationKey> = {
  required: 'auth.validation.emailRequired',
  invalid: 'auth.validation.emailInvalid',
  tooLong: 'auth.validation.emailTooLong',
};

/** A rule of the password checklist: met, broken, or not met yet (still being typed). */
type RuleState = 'met' | 'unmet' | 'pending';

/**
 * Log in or sign up: email and password, plus a confirmation when signing up.
 *
 * Signing up checks the fields live: the email once the user has left the field (then on every keystroke, until it is
 * fixed), the password against a checklist that fills in as they type, and the confirmation as soon as it can no
 * longer become a match. Submitting with a problem shows every message and focuses the first wrong field.
 */
export function AuthForm(props: AuthFormProps) {
  const { t } = useI18n();
  const ids = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState({ email: false, password: false, confirm: false });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isRegister = props.mode === 'register';
  const texts = isRegister ? 'auth.register' : 'auth.login';

  const touch = (field: keyof typeof touched) => () => {
    if (!touched[field]) setTouched({ ...touched, [field]: true });
  };

  // Sign-up checks (unused when logging in).
  const emailIssue = emailProblem(email);
  const showEmailIssue = emailIssue !== null && (touched.email || submitted);
  const rules = checkPassword(password);
  const passwordOk = isPasswordValid(rules);
  const showPasswordIssue = !passwordOk && (touched.password || submitted);
  const ruleState = (met: boolean): RuleState => (met ? 'met' : showPasswordIssue ? 'unmet' : 'pending');
  const confirmState: 'required' | 'mismatch' | 'match' | null =
    confirm === ''
      ? touched.confirm || submitted
        ? 'required'
        : null
      : confirm === password
        ? 'match'
        : touched.confirm || submitted || passwordLength(confirm) >= passwordLength(password)
          ? 'mismatch'
          : null;

  const focus = (field: string) => {
    document.getElementById(`${ids}-${field}`)?.focus();
  };

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (isRegister) {
      setSubmitted(true);
      const firstWrong = emailIssue ? 'email' : !passwordOk ? 'password' : confirm !== password ? 'confirm' : null;
      if (firstWrong) {
        focus(firstWrong);
        return;
      }
    }
    setBusy(true);
    try {
      await nextFrame();
      if (props.mode === 'register') props.onRegistered(await register(email.trim(), password), email.trim());
      else props.onDone(await login(email, password));
    } catch (e) {
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  const describedBy = (...parts: (string | false)[]) =>
    parts.filter(Boolean).map((part) => `${ids}-${String(part)}`).join(' ') || undefined;

  return (
    <form className="auth-form" noValidate={isRegister} onSubmit={(e) => void submit(e)}>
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
          aria-invalid={isRegister && showEmailIssue}
          aria-describedby={describedBy(isRegister && 'email-message')}
          onChange={(e) => {
            setEmail(e.target.value);
          }}
          onBlur={touch('email')}
        />
        {isRegister && (
          <p id={`${ids}-email-message`} className="auth-message" data-tone="error" aria-live="polite">
            {showEmailIssue && t(EMAIL_MESSAGES[emailIssue])}
          </p>
        )}
      </div>

      <div className="auth-field">
        <label htmlFor={`${ids}-password`}>{t('auth.password')}</label>
        <PasswordInput
          id={`${ids}-password`}
          required
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          value={password}
          aria-invalid={isRegister && showPasswordIssue}
          aria-describedby={describedBy(isRegister && 'rules', isRegister && 'hint')}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
          onBlur={touch('password')}
        />
        {isRegister && (
          <div id={`${ids}-rules`} className="auth-rules">
            <p>{t('auth.validation.passwordRules')}</p>
            <ul>
              <Rule state={ruleState(rules.length)}>
                {t('auth.validation.passwordLength', { min: MIN_PASSWORD_LENGTH, count: passwordLength(password) })}
              </Rule>
              <Rule state={ruleState(rules.uppercase)}>{t('auth.validation.passwordUppercase')}</Rule>
              <Rule state={ruleState(rules.lowercase)}>{t('auth.validation.passwordLowercase')}</Rule>
              <Rule state={ruleState(rules.digit)}>{t('auth.validation.passwordDigit')}</Rule>
              <Rule state={ruleState(rules.special)}>{t('auth.validation.passwordSpecial')}</Rule>
            </ul>
          </div>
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
            aria-invalid={confirmState === 'mismatch' || confirmState === 'required'}
            aria-describedby={describedBy('confirm-message')}
            onChange={(e) => {
              setConfirm(e.target.value);
            }}
            onBlur={touch('confirm')}
          />
          <p
            id={`${ids}-confirm-message`}
            className="auth-message"
            data-tone={confirmState === 'match' ? 'success' : 'error'}
            aria-live="polite"
          >
            {confirmState === 'required' && t('auth.validation.confirmRequired')}
            {confirmState === 'mismatch' && t('auth.passwordMismatch')}
            {confirmState === 'match' && t('auth.validation.confirmMatch')}
          </p>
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

const RULE_ICONS: Record<RuleState, string> = {
  met: 'M3.5 8.5 6.5 11.5 12.5 4.5',
  unmet: 'M4.5 4.5l7 7M11.5 4.5l-7 7',
  pending: '',
};

function Rule({ state, children }: { state: RuleState; children: string }) {
  const { t } = useI18n();
  return (
    <li data-state={state}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {state === 'pending' ? <circle cx="8" cy="8" r="2.5" fill="currentColor" stroke="none" /> : <path d={RULE_ICONS[state]} />}
      </svg>
      {children}
      {state !== 'pending' && (
        <span className="sr-only"> ({t(state === 'met' ? 'auth.validation.met' : 'auth.validation.unmet')})</span>
      )}
    </li>
  );
}
