import { useState, type SubmitEvent } from 'react';
import type { Device } from '../../lib/storage';
import { logout, unlock } from '../../lib/vault';
import { Alert } from '../components/Alert';
import { Field } from '../components/Field';
import { useAction } from '../useAction';

/** The device is logged in but the vault is locked: asks for the password only. */
export function UnlockScreen({ device, onDone }: { device: Device; onDone: () => Promise<void> }) {
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction(onDone);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(() => unlock(password));
  };

  return (
    <form className="stack" onSubmit={submit}>
      <h1>Unlock</h1>
      <p className="muted">
        {device.email} on {new URL(device.serverUrl).host}
      </p>
      <Field
        label="Password"
        type="password"
        required
        autoFocus
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
      <Alert message={error} />
      <button type="submit" className="btn" disabled={busy}>
        {busy ? 'Deriving keys…' : 'Unlock'}
      </button>
      <button type="button" className="link-button" disabled={busy} onClick={() => void run(logout)}>
        Log out
      </button>
    </form>
  );
}
