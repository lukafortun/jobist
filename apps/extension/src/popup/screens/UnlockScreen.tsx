import { useState, type SubmitEvent } from 'react';
import { useI18n } from '../../i18n';
import type { Device } from '../../lib/storage';
import { logout, unlock } from '../../lib/vault';
import { Alert } from '../components/Alert';
import { Field } from '../components/Field';
import { useAction } from '../useAction';

/** The device is logged in but the vault is locked: asks for the password only. */
export function UnlockScreen({ device, onDone }: { device: Device; onDone: () => Promise<void> }) {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction(onDone);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(() => unlock(password));
  };

  return (
    <form className="stack" onSubmit={submit}>
      <h1>{t('unlock.title')}</h1>
      <p className="muted">
        {t('unlock.account', { email: device.email, server: new URL(device.serverUrl).host })}
      </p>
      <Field
        label={t('common.password')}
        type="password"
        required
        autoFocus
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
      <Alert message={error} />
      <button type="submit" className="btn" disabled={busy}>
        {t(busy ? 'common.derivingKeys' : 'unlock.title')}
      </button>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void run(logout)}>
        {t('common.logOut')}
      </button>
    </form>
  );
}
