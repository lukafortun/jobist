import { Check, Dot, X, type LucideIcon } from 'lucide-react';
import { useI18n } from '../i18n';
import { checkPassword, MIN_PASSWORD_LENGTH, passwordLength } from '../lib/validation';
import { PasswordInput } from './PasswordInput';
import type { NewPassword } from './useNewPassword';

/** A rule of the password checklist: met, broken, or not met yet (still being typed). */
type RuleState = 'met' | 'unmet' | 'pending';

/** A new password, with the checklist of its rules, and its confirmation. The state comes from `useNewPassword`. */
export function NewPasswordFields({ label, value }: { label: string; value: NewPassword }) {
  const { t } = useI18n();
  const { id, password, confirm, valid, showPassword, showConfirm } = value;
  const rules = checkPassword(password);
  const showPasswordIssue = !valid && showPassword;
  const ruleState = (met: boolean): RuleState => (met ? 'met' : showPasswordIssue ? 'unmet' : 'pending');
  const confirmState: 'required' | 'mismatch' | 'match' | null =
    confirm === ''
      ? showConfirm
        ? 'required'
        : null
      : confirm === password
        ? 'match'
        : showConfirm || passwordLength(confirm) >= passwordLength(password)
          ? 'mismatch'
          : null;

  return (
    <>
      <div className="field">
        <label htmlFor={`${id}-password`}>{label}</label>
        <PasswordInput
          id={`${id}-password`}
          required
          autoComplete="new-password"
          value={password}
          aria-invalid={showPasswordIssue}
          aria-describedby={`${id}-rules`}
          onChange={(e) => {
            value.setPassword(e.target.value);
          }}
          onBlur={() => {
            value.touch('password');
          }}
        />
        <div id={`${id}-rules`} className="auth-rules">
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
      </div>

      <div className="field">
        <label htmlFor={`${id}-confirm`}>{t('auth.confirmPassword')}</label>
        <PasswordInput
          id={`${id}-confirm`}
          required
          autoComplete="new-password"
          value={confirm}
          aria-invalid={confirmState === 'mismatch' || confirmState === 'required'}
          aria-describedby={`${id}-confirm-message`}
          onChange={(e) => {
            value.setConfirm(e.target.value);
          }}
          onBlur={() => {
            value.touch('confirm');
          }}
        />
        <p
          id={`${id}-confirm-message`}
          className="field-message"
          data-tone={confirmState === 'match' ? 'success' : 'error'}
          aria-live="polite"
        >
          {confirmState === 'required' && t('auth.validation.confirmRequired')}
          {confirmState === 'mismatch' && t('auth.passwordMismatch')}
          {confirmState === 'match' && t('auth.validation.confirmMatch')}
        </p>
      </div>
    </>
  );
}

const RULE_ICONS: Record<RuleState, LucideIcon> = { met: Check, unmet: X, pending: Dot };

function Rule({ state, children }: { state: RuleState; children: string }) {
  const { t } = useI18n();
  const Icon = RULE_ICONS[state];
  return (
    <li data-state={state}>
      <Icon size={16} strokeWidth={state === 'pending' ? 5 : 2.4} />
      {children}
      {state !== 'pending' && (
        <span className="sr-only"> ({t(state === 'met' ? 'auth.validation.met' : 'auth.validation.unmet')})</span>
      )}
    </li>
  );
}
