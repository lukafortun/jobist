import { useEffect, useState, type SubmitEvent } from 'react';
import { Applications } from './Applications';
import { ApiError } from './lib/api';
import {
  fetchMe,
  login,
  logout,
  register,
  unlock,
  verifyEmail,
  WrongPasswordError,
  type Me,
  type RegisterResult,
  type Session,
} from './lib/auth';
import { VAULT_PATH } from './lib/routes';
import { clearSession, isIdle, onLock, recordActivity, restoreSession, saveSession } from './lib/vault';

type View =
  | { name: 'loading' }
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'recovery-key'; session: Session; recoveryKey: string; isAdmin: boolean }
  | { name: 'check-email'; email: string; recoveryKey: string }
  | { name: 'email-verified'; error: string | null }
  | { name: 'unlock'; me: Me }
  | { name: 'home'; session: Session };

const MIN_PASSWORD_LENGTH = 12;

const errorMessage = (error: unknown) => {
  if (error instanceof WrongPasswordError) return 'Incorrect password.';
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'invalid_credentials':
        return 'Incorrect email or password.';
      case 'account_exists':
        return 'An account already exists with this email.';
      case 'registration_closed':
        return 'Registration is closed on this instance.';
      case 'too_many_requests':
        return 'Too many attempts. Wait a minute and try again.';
      case 'invalid_verification_token':
        return 'This link is invalid or has expired. Sign up again to get a new one.';
    }
    if (error.status === 400) return 'Invalid data.';
    return `Server error (${String(error.status)} ${error.code}).`;
  }
  if (error instanceof TypeError) return 'Server unreachable.';
  return 'Unexpected error.';
};

/**
 * Activates the account of a verification link (`/verify#token=…`). Cached by token: React runs effects twice in
 * development, and a token works only once.
 */
const verifications = new Map<string, Promise<View>>();
const verifyFromLink = (token: string) => {
  let result = verifications.get(token);
  if (!result) {
    result = verifyEmail(token).then(
      (): View => ({ name: 'email-verified', error: null }),
      (e: unknown): View => ({ name: 'email-verified', error: errorMessage(e) }),
    );
    verifications.set(token, result);
  }
  return result;
};

/**
 * Picks the screen to show: a verification link, or else from the server session and the stored DEK. Re-run at
 * startup and after every lock.
 */
const resolveView = async (): Promise<View> => {
  if (window.location.pathname === '/verify') {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
    const view = await verifyFromLink(token);
    // The link is used: leave it, so a reload does not replay it.
    window.history.replaceState(null, '', VAULT_PATH);
    return view;
  }
  let me: Me;
  try {
    me = await fetchMe();
  } catch {
    return { name: 'login' };
  }
  const session = await restoreSession();
  if (session?.userId === me.userId && session.dekVersion === me.dekVersion) return { name: 'home', session };
  return { name: 'unlock', me };
};

/** Lets React paint the "busy" state before Argon2 blocks the main thread. */
const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 20));

export function App() {
  const [view, setView] = useState<View>({ name: 'loading' });

  useEffect(() => {
    const refresh = () => {
      void resolveView().then(setView);
    };
    refresh();
    return onLock(refresh);
  }, []);

  // While unlocked: record activity, and lock after IDLE_TIMEOUT_MS without any.
  const unlocked = view.name === 'home';
  useEffect(() => {
    if (!unlocked) return;
    const events = ['pointerdown', 'keydown', 'scroll'] as const;
    events.forEach((event) => {
      window.addEventListener(event, recordActivity, { passive: true });
    });
    const timer = setInterval(() => {
      if (isIdle()) clearSession();
    }, 30 * 1000);
    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, recordActivity);
      });
      clearInterval(timer);
    };
  }, [unlocked]);

  const enter = (session: Session) => {
    saveSession(session);
    setView({ name: 'home', session });
  };

  /** Ends the server session, then clears the DEK in every tab (which brings every tab back to the login form). */
  const logOut = async (session?: Session) => {
    await logout(session).catch(() => undefined);
    clearSession();
  };

  return (
    <main>
      <h1>
        <a href="/">Jobist</a>
      </h1>
      {view.name === 'loading' && <p>Loading…</p>}
      {view.name === 'login' && (
        <AuthForm
          mode="login"
          onDone={enter}
          onSwitch={() => {
            setView({ name: 'register' });
          }}
        />
      )}
      {view.name === 'register' && (
        <AuthForm
          mode="register"
          onRegistered={(result, email) => {
            setView(
              result.kind === 'created'
                ? { name: 'recovery-key', ...result }
                : { name: 'check-email', email, recoveryKey: result.recoveryKey },
            );
          }}
          onSwitch={() => {
            setView({ name: 'login' });
          }}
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
          <button
            type="button"
            onClick={() => {
              enter(view.session);
            }}
          >
            I've saved my key
          </button>
        </section>
      )}
      {view.name === 'check-email' && (
        <section>
          <h2>Check your inbox</h2>
          <p>
            We sent a link to <strong>{view.email}</strong>. Open it to activate your account. (If this address already
            has an account, you will get an email saying so instead.)
          </p>
          <p>
            Meanwhile, here is your recovery key. It lets you get your data back if you forget your password. Write it
            down somewhere safe: it will never be shown again, and no one can retrieve it for you.
          </p>
          <pre>{view.recoveryKey}</pre>
          <button
            type="button"
            onClick={() => {
              setView({ name: 'login' });
            }}
          >
            I've saved my key
          </button>
        </section>
      )}
      {view.name === 'email-verified' && (
        <section>
          <h2>{view.error ? 'Activation failed' : 'Email confirmed'}</h2>
          <p role={view.error ? 'alert' : undefined}>{view.error ?? 'Your account is ready. You can now log in.'}</p>
          <button
            type="button"
            onClick={() => {
              setView(view.error ? { name: 'register' } : { name: 'login' });
            }}
          >
            {view.error ? 'Sign up' : 'Log in'}
          </button>
        </section>
      )}
      {view.name === 'unlock' && <UnlockForm me={view.me} onUnlocked={enter} onLogOut={() => void logOut()} />}
      {view.name === 'home' && (
        <section>
          <h2>Logged in</h2>
          <p>
            {view.session.email} (id {view.session.userId}, key version {view.session.dekVersion})
          </p>
          <button
            type="button"
            onClick={() => {
              view.session.dek.fill(0);
              clearSession();
            }}
          >
            Lock
          </button>{' '}
          <button type="button" onClick={() => void logOut(view.session)}>
            Log out
          </button>
          <Applications session={view.session} />
        </section>
      )}
    </main>
  );
}

function UnlockForm({ me, onUnlocked, onLogOut }: { me: Me; onUnlocked: (session: Session) => void; onLogOut: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await nextFrame();
      onUnlocked(await unlock(me, password));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)}>
      <h2>Unlock</h2>
      <p>Logged in as {me.email}. Enter your password to unlock your data.</p>
      <p>
        <label>
          Password{' '}
          <input
            type="password"
            required
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
            }}
          />
        </label>
      </p>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy}>
        {busy ? 'Deriving keys…' : 'Unlock'}
      </button>{' '}
      <button type="button" onClick={onLogOut} disabled={busy}>
        Log out
      </button>
    </form>
  );
}

type AuthFormProps =
  | { mode: 'login'; onDone: (session: Session) => void; onSwitch: () => void }
  | {
      mode: 'register';
      onRegistered: (result: RegisterResult, email: string) => void;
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
      if (props.mode === 'register') props.onRegistered(await register(email, password), email);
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
