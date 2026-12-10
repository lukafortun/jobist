import { useState, type SubmitEvent } from 'react';
import { disconnect, login } from '../../lib/vault';
import { Alert } from '../components/Alert';
import { Field } from '../components/Field';
import { useAction } from '../useAction';

/** Logs in to the chosen server, which registers this browser as a device of the account. */
export function LoginScreen({ serverUrl, onDone }: { serverUrl: string; onDone: () => Promise<void> }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction(onDone);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(() => login(email, password));
  };

  return (
    <form className="stack" onSubmit={submit}>
      <h1>Log in</h1>
      <p className="muted">
        to <strong>{new URL(serverUrl).host}</strong>
      </p>
      <Field label="Email" type="email" required autoFocus autoComplete="email" value={email} onChange={setEmail} />
      <Field
        label="Password"
        type="password"
        required
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
      <Alert message={error} />
      <button type="submit" className="btn" disabled={busy}>
        {busy ? 'Deriving keys…' : 'Log in'}
      </button>
      <button type="button" className="link-button" disabled={busy} onClick={() => void run(disconnect)}>
        Use another server
      </button>
    </form>
  );
}
