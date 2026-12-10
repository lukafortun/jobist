import { useState, type SubmitEvent } from 'react';
import { connect } from '../../lib/vault';
import { Alert } from '../components/Alert';
import { Field } from '../components/Field';
import { useAction } from '../useAction';

/** First screen: the address of the user's Jobist server. */
export function ConnectScreen({ onDone }: { onDone: () => Promise<void> }) {
  const [serverUrl, setServerUrl] = useState('');
  const { busy, error, run } = useAction(onDone);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Immediately: connect() asks for a permission, which needs the click to be still going on.
    void run(() => connect(serverUrl), { immediate: true });
  };

  return (
    <form className="stack" onSubmit={submit}>
      <h1>Connect to your Jobist</h1>
      <p className="muted">The address of your Jobist server. The extension only gets access to this site.</p>
      <Field label="Server" required autoFocus placeholder="jobist.example.com" value={serverUrl} onChange={setServerUrl} />
      <Alert message={error} />
      <button type="submit" className="btn" disabled={busy}>
        {busy ? 'Connecting…' : 'Connect'}
      </button>
    </form>
  );
}
