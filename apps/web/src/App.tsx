import { useEffect, useState, type SubmitEvent } from 'react';
import { Applications } from './Applications';
import { richText, useI18n } from './i18n';
import { LanguageSelect } from './LanguageSelect';
import {
  fetchMe,
  login,
  logout,
  register,
  unlock,
  verifyEmail,
  type Me,
  type RegisterResult,
  type Session,
} from './lib/auth';
import { describeError } from './lib/errors';
import { VAULT_PATH } from './lib/routes';
import { clearSession, isIdle, onLock, recordActivity, restoreSession, saveSession } from './lib/vault';

type View =
  | { name: 'loading' }
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'recovery-key'; session: Session; recoveryKey: string; isAdmin: boolean }
  | { name: 'check-email'; email: string; recoveryKey: string }
  // The raw error, translated when shown: the result is cached, and the language may change meanwhile.
  | { name: 'email-verified'; failure: { error: unknown } | null }
  | { name: 'unlock'; me: Me }
  | { name: 'home'; session: Session };

const MIN_PASSWORD_LENGTH = 12;

/**
 * Activates the account of a verification link (`/verify#token=…`). Cached by token: React runs effects twice in
 * development, and a token works only once.
 */
const verifications = new Map<string, Promise<View>>();
const verifyFromLink = (token: string) => {
  let result = verifications.get(token);
  if (!result) {
    result = verifyEmail(token).then(
      (): View => ({ name: 'email-verified', failure: null }),
      (error: unknown): View => ({ name: 'email-verified', failure: { error } }),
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
  const { t } = useI18n();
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
        <a href="/">{t('common.appName')}</a>
      </h1>
      <LanguageSelect placement="bottom" />
      {view.name === 'loading' && <p>{t('common.loading')}</p>}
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
          <h2>{t(view.isAdmin ? 'auth.recoveryKey.createdAdmin' : 'auth.recoveryKey.created')}</h2>
          <p>{t('auth.recoveryKey.explanation')}</p>
          <pre>{view.recoveryKey}</pre>
          <button
            type="button"
            onClick={() => {
              enter(view.session);
            }}
          >
            {t('auth.recoveryKey.saved')}
          </button>
        </section>
      )}
      {view.name === 'check-email' && (
        <section>
          <h2>{t('auth.checkEmail.title')}</h2>
          <p>{richText(t('auth.checkEmail.text'), { email: <strong>{view.email}</strong> })}</p>
          <p>{t('auth.recoveryKey.meanwhile')}</p>
          <pre>{view.recoveryKey}</pre>
          <button
            type="button"
            onClick={() => {
              setView({ name: 'login' });
            }}
          >
            {t('auth.recoveryKey.saved')}
          </button>
        </section>
      )}
      {view.name === 'email-verified' && (
        <section>
          <h2>{t(view.failure ? 'auth.emailVerified.failed' : 'auth.emailVerified.title')}</h2>
          <p role={view.failure ? 'alert' : undefined}>
            {view.failure ? describeError(t, view.failure.error) : t('auth.emailVerified.ready')}
          </p>
          <button
            type="button"
            onClick={() => {
              setView(view.failure ? { name: 'register' } : { name: 'login' });
            }}
          >
            {t(view.failure ? 'auth.register.submit' : 'auth.login.submit')}
          </button>
        </section>
      )}
      {view.name === 'unlock' && <UnlockForm me={view.me} onUnlocked={enter} onLogOut={() => void logOut()} />}
      {view.name === 'home' && (
        <section>
          <h2>{t('vault.loggedIn')}</h2>
          <p>
            {t('vault.account', {
              email: view.session.email,
              id: view.session.userId,
              version: view.session.dekVersion,
            })}
          </p>
          <button
            type="button"
            onClick={() => {
              view.session.dek.fill(0);
              clearSession();
            }}
          >
            {t('vault.lock')}
          </button>{' '}
          <button type="button" onClick={() => void logOut(view.session)}>
            {t('vault.logOut')}
          </button>
          <Applications session={view.session} />
        </section>
      )}
    </main>
  );
}

function UnlockForm({ me, onUnlocked, onLogOut }: { me: Me; onUnlocked: (session: Session) => void; onLogOut: () => void }) {
  const { t } = useI18n();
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
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)}>
      <h2>{t('auth.unlock.title')}</h2>
      <p>{t('auth.unlock.text', { email: me.email })}</p>
      <p>
        <label>
          {t('auth.password')}{' '}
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
        {busy ? t('auth.deriving') : t('auth.unlock.submit')}
      </button>{' '}
      <button type="button" onClick={onLogOut} disabled={busy}>
        {t('vault.logOut')}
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
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isRegister = props.mode === 'register';
  const texts = isRegister ? 'auth.register' : 'auth.login';

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (isRegister && password !== confirm) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    setBusy(true);
    try {
      await nextFrame();
      if (props.mode === 'register') props.onRegistered(await register(email, password), email);
      else props.onDone(await login(email, password));
    } catch (e) {
      setError(describeError(t, e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)}>
      <h2>{t(`${texts}.title`)}</h2>
      <p>
        <label>
          {t('auth.email')}{' '}
          <input type="email" required autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); }} />
        </label>
      </p>
      <p>
        <label>
          {t('auth.password')}{' '}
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
            {t('auth.confirmPassword')}{' '}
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
        {busy ? t('auth.deriving') : t(`${texts}.submit`)}
      </button>{' '}
      <button type="button" onClick={props.onSwitch} disabled={busy}>
        {t(`${texts}.switch`)}
      </button>
    </form>
  );
}
