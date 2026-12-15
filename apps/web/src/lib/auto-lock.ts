/** How long the vault stays unlocked without being used: the user's choice, for this browser, shared by its tabs. */

/** Delays offered, in minutes. Never locking is not one of them: the data key would stay readable for good. */
export const AUTO_LOCK_DELAYS = [5, 15, 30, 60, 120, 480] as const;
export type AutoLockDelay = (typeof AUTO_LOCK_DELAYS)[number];

export const DEFAULT_AUTO_LOCK: AutoLockDelay = 120;

const STORAGE_KEY = 'jobist.auto-lock';

/** The delay chosen, in minutes; the default one if there is none, or if what is stored is not an offered delay. */
export const getAutoLock = (): AutoLockDelay => {
  const stored = Number(localStorage.getItem(STORAGE_KEY));
  return AUTO_LOCK_DELAYS.find((delay) => delay === stored) ?? DEFAULT_AUTO_LOCK;
};

export const setAutoLock = (delay: AutoLockDelay) => {
  localStorage.setItem(STORAGE_KEY, String(delay));
};
