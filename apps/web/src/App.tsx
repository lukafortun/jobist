import { useState, type SubmitEvent } from 'react';
import { ApiError } from './lib/api';
import { login, logout, register, type Session } from './lib/auth';

type View =
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'recovery-key'; session: Session; recoveryKey: string; isAdmin: boolean }
  | { name: 'home'; session: Session };

const MIN_PASSWORD_LENGTH = 12;

const errorMessage = (error: unknown) => {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'invalid_credentials':
        return 'Incorrect email or password.';
      case 'account_exists':
        return 'An account already exists with this email.';
      case 'registration_closed':
        return 'Registration is closed on this instance.';
    }
    if (error.status === 400) return 'Invalid data.';
    return `Server error (${String(error.status)} ${error.code}).`;
  }
  if (error instanceof TypeError) return 'Server unreachable.';
  return 'Unexpected error.';
};

/** Lets React paint the "busy" state before Argon2 blocks the main thread. */
const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 20));

export function App() {
  const [view, setView] = useState<View>({ name: 'login' });

  return (
    <main>
      <h1>Jobist</h1>
      {view.name === 'login' && (
        <AuthForm
          mode="login"
          onDone={(session) => { setView({ name: 'home', session }); }}
          onSwitch={() => { setView({ name: 'register' }); }}
        />
      )}
      {view.name === 'register' && (
        <AuthForm
          mode="register"
          onRegistered={(result) => { setView({ name: 'recovery-key', ...result }); }}
          onSwitch={() => { setView({ name: 'login' }); }}
        />
      )}
      {view.name === 'recovery-key' && (
        <section>
          <h2>Account created{view.isAdmin ? ' (administrator)' : ''}</h2>
          <p>
            Here is your recovery key. It lets you get your data back if you forget your password. Write it down
            somewhere safe: it will never be shown again, and no one can retrieve it for you.
          </p>
          <pre>{view.recoveryKey}</pre>
          <button type="button" onClick={() => { setView({ name: 'home', session: view.session }); }}>
            I've saved my key
          </button>
        </section>
      )}
      {view.name === 'home' && (
        <section>
          <h2>Logged in</h2>
          <p>
            {view.session.email} (id {view.session.userId}, key version {view.session.dekVersion})
          </p>
          <button
            type="button"
            onClick={() => {
              void logout(view.session).catch(() => undefined);
              setView({ name: 'login' });
            }}
          >
            Log out
          </button>
        </section>
      )}
    </main>
  );
}

type AuthFormProps =
  | { mode: 'login'; onDone: (session: Session) => void; onSwitch: () => void }
  | {
      mode: 'register';
      onRegistered: (result: { session: Session; recoveryKey: string; isAdmin: boolean }) => void;
      onSwitch: () => void;
    };

function AuthForm(props: AuthFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isRegister = props.mode === 'register';

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (isRegister && password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await nextFrame();
      if (props.mode === 'register') props.onRegistered(await register(email, password));
      else props.onDone(await login(email, password));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)}>
      <h2>{isRegister ? 'Sign up' : 'Log in'}</h2>
      <p>
        <label>
          Email{' '}
          <input type="email" required autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); }} />
        </label>
      </p>
      <p>
        <label>
          Password{' '}
          <input
            type="password"
            required
            minLength={isRegister ? MIN_PASSWORD_LENGTH : undefined}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => { setPassword(e.target.value); }}
          />
        </label>
      </p>
      {isRegister && (
        <p>
          <label>
            Confirm password{' '}
            <input
              type="password"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => { setConfirm(e.target.value); }}
            />
          </label>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy}>
        {busy ? 'Deriving keys…' : isRegister ? 'Sign up' : 'Log in'}
      </button>{' '}
      <button type="button" onClick={props.onSwitch} disabled={busy}>
        {isRegister ? 'I already have an account' : 'Create an account'}
      </button>
    </form>
  );
}
