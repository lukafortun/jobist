/**
 * Keeps the unlocked session (and its DEK) across page reloads, as long as the browser is open:
 *
 * - stored in `sessionStorage`: survives a reload, erased when the tab is closed;
 * - shared between the open tabs of the app through a `BroadcastChannel`: a new tab asks the others;
 * - locked after {@link IDLE_TIMEOUT_MS} without activity in any tab. This also covers browsers that restore
 *   `sessionStorage` when they restart ("continue where you left off").
 *
 * Trade-off: the DEK is readable by any script running on the page (XSS). Accepted for this app; the
 * alternative is to ask for the password after every reload.
 */
import type { Session } from './auth';
import { fromB64, toB64 } from './b64';

/** The session locks itself after this much inactivity, in all tabs. */
export const IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000;

const STORAGE_KEY = 'jobist.vault';
/** How long a new tab waits for another tab to share its session. */
const ASK_TIMEOUT_MS = 200;
/** Activity is recorded (and broadcast) at most this often. */
const ACTIVITY_RESOLUTION_MS = 30 * 1000;

interface Stored {
  userId: string;
  email: string;
  dekVersion: number;
  dek: string;
  /** Last user activity, in any tab (ms since epoch). */
  lastActivity: number;
}

type Message =
  | { type: 'ask' }
  | { type: 'share'; stored: Stored }
  | { type: 'activity'; at: number }
  | { type: 'lock' };

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('jobist.vault');
const lockListeners = new Set<() => void>();

const read = (): Stored | null => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw === null ? null : (JSON.parse(raw) as Stored);
  } catch {
    return null;
  }
};

const write = (stored: Stored) => {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
};

const isExpired = (stored: Stored) => Date.now() - stored.lastActivity > IDLE_TIMEOUT_MS;

const toSession = ({ userId, email, dekVersion, dek }: Stored): Session => ({
  userId,
  email,
  dekVersion,
  dek: fromB64(dek),
});

const lockHere = () => {
  sessionStorage.removeItem(STORAGE_KEY);
  lockListeners.forEach((listener) => {
    listener();
  });
};

channel?.addEventListener('message', ({ data }: MessageEvent<Message>) => {
  switch (data.type) {
    case 'ask': {
      const stored = read();
      if (stored && !isExpired(stored)) channel.postMessage({ type: 'share', stored } satisfies Message);
      break;
    }
    case 'activity': {
      const stored = read();
      if (stored && data.at > stored.lastActivity) write({ ...stored, lastActivity: data.at });
      break;
    }
    case 'lock':
      if (read()) lockHere();
      break;
    case 'share':
      break;
  }
});

/** Stores a freshly unlocked session (after login, registration, or unlock). */
export function saveSession({ userId, email, dekVersion, dek }: Session) {
  write({ userId, email, dekVersion, dek: toB64(dek), lastActivity: Date.now() });
}

/**
 * Returns the stored session of this tab or, failing that, the one of another open tab.
 *
 * @returns `null` if no tab is unlocked, or if the session has been idle for too long.
 */
export async function restoreSession(): Promise<Session | null> {
  const local = read();
  if (local) {
    if (!isExpired(local)) return toSession(local);
    sessionStorage.removeItem(STORAGE_KEY);
  }
  if (!channel) return null;

  const shared = await new Promise<Stored | null>((resolve) => {
    const onMessage = ({ data }: MessageEvent<Message>) => {
      if (data.type !== 'share' || isExpired(data.stored)) return;
      clearTimeout(timer);
      channel.removeEventListener('message', onMessage);
      resolve(data.stored);
    };
    const timer = setTimeout(() => {
      channel.removeEventListener('message', onMessage);
      resolve(null);
    }, ASK_TIMEOUT_MS);
    channel.addEventListener('message', onMessage);
    channel.postMessage({ type: 'ask' } satisfies Message);
  });
  if (!shared) return null;
  write(shared);
  return toSession(shared);
}

/** Records user activity, which postpones the idle lock in every tab. */
export function recordActivity() {
  const stored = read();
  const now = Date.now();
  if (!stored || now - stored.lastActivity < ACTIVITY_RESOLUTION_MS) return;
  write({ ...stored, lastActivity: now });
  channel?.postMessage({ type: 'activity', at: now } satisfies Message);
}

/** `true` if the session of this tab has been idle for longer than {@link IDLE_TIMEOUT_MS}. */
export function isIdle() {
  const stored = read();
  return stored !== null && isExpired(stored);
}

/** Forgets the session in this tab and in every other tab (lock or logout). */
export function clearSession() {
  lockHere();
  channel?.postMessage({ type: 'lock' } satisfies Message);
}

/** Calls `listener` when the session is cleared, here or in another tab. Returns the unsubscribe function. */
export function onLock(listener: () => void) {
  lockListeners.add(listener);
  return () => {
    lockListeners.delete(listener);
  };
}
