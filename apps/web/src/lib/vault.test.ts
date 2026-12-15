import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AUTO_LOCK, setAutoLock } from './auto-lock';
import { clearSession, isIdle, onLock, recordActivity, restoreSession, saveSession } from './vault';

const IDLE_TIMEOUT_MS = DEFAULT_AUTO_LOCK * 60_000;

const session = { userId: 'u1', email: 'a@example.com', dekVersion: 1, dek: Uint8Array.from({ length: 32 }, (_, i) => i) };

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('vault', () => {
  it('restores the saved session, DEK included', async () => {
    saveSession(session);
    expect(await restoreSession()).toEqual(session);
  });

  it('restores nothing when no tab is unlocked', async () => {
    expect(await restoreSession()).toBeNull();
  });

  it('locks after the idle timeout, unless there was activity', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    saveSession(session);

    vi.setSystemTime(Date.now() + IDLE_TIMEOUT_MS - 60_000);
    expect(isIdle()).toBe(false);
    recordActivity();

    vi.setSystemTime(Date.now() + IDLE_TIMEOUT_MS - 60_000);
    expect(isIdle()).toBe(false);

    vi.setSystemTime(Date.now() + 2 * 60_000);
    expect(isIdle()).toBe(true);
    expect(await restoreSession()).toBeNull();
  });

  it('locks after the delay the user chose, at once for an open session', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    saveSession(session);
    vi.setSystemTime(Date.now() + 10 * 60_000);
    expect(isIdle()).toBe(false);
    setAutoLock(5);
    expect(isIdle()).toBe(true);
    localStorage.setItem('jobist.auto-lock', 'forever');
    expect(isIdle()).toBe(false);
  });

  it('clears the session and notifies listeners', async () => {
    const listener = vi.fn();
    const unsubscribe = onLock(listener);
    saveSession(session);

    clearSession();
    unsubscribe();

    expect(listener).toHaveBeenCalledOnce();
    expect(await restoreSession()).toBeNull();
  });
});
