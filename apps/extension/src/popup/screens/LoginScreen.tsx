import { useState, type SubmitEvent } from 'react';
import { richText, useI18n } from '../../i18n';
import { disconnect, login } from '../../lib/vault';
import { Alert } from '../components/Alert';
import { Field } from '../components/Field';
import { useAction } from '../useAction';

/** Logs in to the chosen server, which registers this browser as a device of the account. */
export function LoginScreen({ serverUrl, onDone }: { serverUrl: string; onDone: () => Promise<void> }) {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction(onDone);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(() => login(email, password));
  };

  return (
    <form className="stack" onSubmit={submit}>
      <h1>{t('common.logIn')}</h1>
      <p className="muted">{richText(t('login.server'), { server: <strong>{new URL(serverUrl).host}</strong> })}</p>
      <Field
        label={t('login.email')}
        type="email"
        required
        autoFocus
        autoComplete="email"
        value={email}
        onChange={setEmail}
      />
      <Field
        label={t('common.password')}
        type="password"
        required
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
      <Alert message={error} />
      <button type="submit" className="btn" disabled={busy}>
        {t(busy ? 'common.derivingKeys' : 'common.logIn')}
      </button>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void run(disconnect)}>
        {t('login.otherServer')}
      </button>
    </form>
  );
}
