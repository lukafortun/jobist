import { useEffect, useState } from 'react';
import { Applications } from './Applications';
import { AuthForm } from './auth/AuthForm';
import { AuthLayout } from './auth/AuthLayout';
import { RecoveryKey } from './auth/RecoveryKey';
import { UnlockForm } from './auth/UnlockForm';
import { richText, useI18n } from './i18n';
import { LanguageSelect } from './LanguageSelect';
import { fetchMe, logout, verifyEmail, type Me, type Session } from './lib/auth';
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

  if (view.name === 'home') return <Vault session={view.session} onLogOut={() => void logOut(view.session)} />;

  return (
    <AuthLayout>
      <AuthScreen view={view} setView={setView} enter={enter} logOut={() => void logOut()} />
    </AuthLayout>
  );
}

/** The card content of every screen before the vault is unlocked. */
function AuthScreen({
  view,
  setView,
  enter,
  logOut,
}: {
  view: Exclude<View, { name: 'home' }>;
  setView: (view: View) => void;
  enter: (session: Session) => void;
  logOut: () => void;
}) {
  const { t } = useI18n();
  switch (view.name) {
    case 'loading':
      return (
        <p className="auth-loading">
          <span className="spinner" aria-hidden="true" />
          {t('common.loading')}
        </p>
      );
    case 'login':
      return (
        <AuthForm
          mode="login"
          onDone={enter}
          onSwitch={() => {
            setView({ name: 'register' });
          }}
        />
      );
    case 'register':
      return (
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
      );
    case 'recovery-key':
      return (
        <RecoveryKey
          title={t(view.isAdmin ? 'auth.recoveryKey.createdAdmin' : 'auth.recoveryKey.created')}
          recoveryKey={view.recoveryKey}
          onContinue={() => {
            enter(view.session);
          }}
        >
          <p className="auth-text">{t('auth.recoveryKey.explanation')}</p>
        </RecoveryKey>
      );
    case 'check-email':
      return (
        <RecoveryKey
          title={t('auth.checkEmail.title')}
          recoveryKey={view.recoveryKey}
          onContinue={() => {
            setView({ name: 'login' });
          }}
        >
          <p className="auth-text">{richText(t('auth.checkEmail.text'), { email: <strong>{view.email}</strong> })}</p>
          <p className="auth-text">{t('auth.recoveryKey.meanwhile')}</p>
        </RecoveryKey>
      );
    case 'email-verified':
      return (
        <div className="auth-form">
          <span className={`auth-badge${view.failure ? ' auth-badge-failed' : ''}`} aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d={view.failure ? 'M7 7l10 10M17 7 7 17' : 'M5 12.5 10 17.5 19 7'} />
            </svg>
          </span>
          <div className="auth-heading">
            <h1>{t(view.failure ? 'auth.emailVerified.failed' : 'auth.emailVerified.title')}</h1>
            {view.failure ? (
              <p role="alert" className="auth-alert">
                {describeError(t, view.failure.error)}
              </p>
            ) : (
              <p className="auth-text">{t('auth.emailVerified.ready')}</p>
            )}
          </div>
          <button
            type="button"
            className="btn auth-submit"
            onClick={() => {
              setView(view.failure ? { name: 'register' } : { name: 'login' });
            }}
          >
            {t(view.failure ? 'auth.register.submit' : 'auth.login.submit')}
          </button>
        </div>
      );
    case 'unlock':
      return <UnlockForm me={view.me} onUnlocked={enter} onLogOut={logOut} />;
  }
}

/** The unlocked vault. Not styled yet: the next screens to build from the Figma. */
function Vault({ session, onLogOut }: { session: Session; onLogOut: () => void }) {
  const { t } = useI18n();
  return (
    <main>
      <h1>
        <a href="/">{t('common.appName')}</a>
      </h1>
      <LanguageSelect placement="bottom" />
      <section>
        <h2>{t('vault.loggedIn')}</h2>
        <p>{t('vault.account', { email: session.email, id: session.userId, version: session.dekVersion })}</p>
        <button
          type="button"
          onClick={() => {
            session.dek.fill(0);
            clearSession();
          }}
        >
          {t('vault.lock')}
        </button>{' '}
        <button type="button" onClick={onLogOut}>
          {t('vault.logOut')}
        </button>
        <Applications session={session} />
      </section>
    </main>
  );
}
