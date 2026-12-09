import { useEffect, useId, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';

/**
 * Shows the recovery key once, with a copy button; "Continue" stays disabled until the user confirms they saved it.
 */
export function RecoveryKey({
  title,
  children,
  recoveryKey,
  onContinue,
}: {
  title: string;
  children: ReactNode;
  recoveryKey: string;
  onContinue: () => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => {
      setCopied(false);
    }, 2000);
    return () => {
      clearTimeout(timer);
    };
  }, [copied]);

  const copy = async () => {
    await navigator.clipboard.writeText(recoveryKey);
    setCopied(true);
  };

  return (
    <div className="auth-form">
      <div className="auth-heading">
        <h1>{title}</h1>
        {children}
      </div>
      <figure className="auth-key">
        <figcaption>{t('auth.recoveryKey.label')}</figcaption>
        <pre>{recoveryKey}</pre>
        <button type="button" className="auth-key-copy" onClick={() => void copy()}>
          <span aria-live="polite">{t(copied ? 'auth.recoveryKey.copied' : 'auth.recoveryKey.copy')}</span>
        </button>
      </figure>
      <label className="auth-check" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={saved}
          onChange={(e) => {
            setSaved(e.target.checked);
          }}
        />
        {t('auth.recoveryKey.confirm')}
      </label>
      <button type="button" className="btn auth-submit" disabled={!saved} onClick={onContinue}>
        {t('auth.recoveryKey.continue')}
      </button>
    </div>
  );
}
