import { useState, type SubmitEvent } from 'react';
import { useI18n } from '../../i18n';
import { connect } from '../../lib/vault';
import { Alert } from '../components/Alert';
import { Field } from '../components/Field';
import { useAction } from '../useAction';

/** First screen: the address of the user's Jobist server. */
export function ConnectScreen({ onDone }: { onDone: () => Promise<void> }) {
  const { t } = useI18n();
  const [serverUrl, setServerUrl] = useState('');
  const { busy, error, run } = useAction(onDone);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Immediately: connect() asks for a permission, which needs the click to be still going on.
    void run(() => connect(serverUrl), { immediate: true });
  };

  return (
    <form className="stack" onSubmit={submit}>
      <h1>{t('connect.title')}</h1>
      <p className="muted">{t('connect.text')}</p>
      <Field
        label={t('connect.server')}
        required
        autoFocus
        placeholder="jobist.example.com"
        value={serverUrl}
        onChange={setServerUrl}
      />
      <Alert message={error} />
      <button type="submit" className="btn" disabled={busy}>
        {t(busy ? 'connect.busy' : 'connect.submit')}
      </button>
    </form>
  );
}
