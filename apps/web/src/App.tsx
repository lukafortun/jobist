import { Check, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AuthForm } from './auth/AuthForm';
import { AuthLayout } from './auth/AuthLayout';
import { ForgotPasswordForm } from './auth/ForgotPasswordForm';
import { RecoverForm } from './auth/RecoverForm';
import { RecoveryKey } from './auth/RecoveryKey';
import { UnlockForm } from './auth/UnlockForm';
import { richText, useI18n } from './i18n';
import { fetchMe, logout, verifyEmail, type Me, type Session } from './lib/auth';
import { describeError } from './lib/errors';
import { RECOVER_PATH, REGISTER_PATH, VAULT_PATH } from './lib/routes';
import { clearSession, isIdle, onLock, recordActivity, restoreSession, saveSession } from './lib/vault';
import { Vault } from './vault/Vault';

type View =
  | { name: 'loading' }
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'recovery-key'; session: Session; recoveryKey: string; isAdmin: boolean }
  | { name: 'check-email'; email: string; recoveryKey: string }
  // The raw error, translated when shown: the result is cached, and the language may change meanwhile.
  | { name: 'email-verified'; failure: { error: unknown } | null }
  | { name: 'forgot'; email: string }
  | { name: 'recover'; email: string }
  | { name: 'recovered'; recoveryKey: string }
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
 * Picks the screen to show: a link sent by email, or else from the server session and the stored DEK. Re-run at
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
  if (window.location.pathname === RECOVER_PATH) {
    return { name: 'recover', email: new URLSearchParams(window.location.hash.slice(1)).get('email') ?? '' };
  }
  let me: Me;
  try {
    me = await fetchMe();
  } catch {
    return { name: window.location.pathname === REGISTER_PATH ? 'register' : 'login' };
  }
  // Already has an account: the sign-up form must not come back at the next logout.
  if (window.location.pathname === REGISTER_PATH) window.history.replaceState(null, '', VAULT_PATH);
  const session = await restoreSession();
  if (session?.userId === me.userId && session.dekVersion === me.dekVersion) return { name: 'home', session };
  return { name: 'unlock', me };
};

export function App() {
  const [view, setView] = useState<View>({ name: 'loading' });

  useEffect(() => {
    const refresh = () => {
      void resolveView().then((next) => {
        // Never replaces a recovery key being shown: it could not be shown again.
        setView((current) => ('recoveryKey' in current ? current : next));
      });
    };
    refresh();
    return onLock(refresh);
  }, []);

  // While unlocked: record activity, and lock after the user's auto-lock delay without any.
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
  const backToLogin = () => {
    // Leaves the address of the recovery link or of the sign-up form, if that is where we are.
    window.history.replaceState(null, '', VAULT_PATH);
    setView({ name: 'login' });
  };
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
          onForgot={(email) => {
            setView({ name: 'forgot', email });
          }}
        />
      );
    case 'forgot':
      return (
        <ForgotPasswordForm
          email={view.email}
          onRecover={(email) => {
            setView({ name: 'recover', email });
          }}
          onBack={backToLogin}
        />
      );
    case 'recover':
      return (
        <RecoverForm
          email={view.email}
          onRecovered={(recoveryKey) => {
            setView({ name: 'recovered', recoveryKey });
            // The server ended every session: locks the tabs still open.
            clearSession();
          }}
          onBack={backToLogin}
        />
      );
    case 'recovered':
      return (
        <RecoveryKey title={t('auth.recover.doneTitle')} recoveryKey={view.recoveryKey} onContinue={backToLogin}>
          <p className="auth-text">{t('auth.recover.doneText')}</p>
        </RecoveryKey>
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
          onSwitch={backToLogin}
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
          onContinue={backToLogin}
        >
          <p className="auth-text">{richText(t('auth.checkEmail.text'), { email: <strong>{view.email}</strong> })}</p>
          <p className="auth-text">{t('auth.recoveryKey.meanwhile')}</p>
        </RecoveryKey>
      );
    case 'email-verified':
      return (
        <div className="auth-form">
          <span className={`auth-badge${view.failure ? ' auth-badge-failed' : ''}`} aria-hidden="true">
            {view.failure ? <X size={22} strokeWidth={2.4} /> : <Check size={22} strokeWidth={2.4} />}
          </span>
          <div className="auth-heading">
            <h1>{t(view.failure ? 'auth.emailVerified.failed' : 'auth.emailVerified.title')}</h1>
            {view.failure ? (
              <p role="alert" className="alert">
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
      return (
        <UnlockForm
          me={view.me}
          onUnlocked={enter}
          onForgot={() => {
            setView({ name: 'forgot', email: view.me.email });
          }}
          onLogOut={logOut}
        />
      );
  }
}
