import { useState } from 'react';
import { describeError } from './errors';

/** Lets React paint the "busy" state before Argon2 blocks the page. */
const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 20));

/**
 * Runs an action with a busy state and an error message; `onDone` after success. By default it first lets the busy
 * state paint (Argon2 blocks the page); `immediate` skips that, for actions that must start within the user's click
 * (asking for a permission).
 */
export const useAction = (onDone: () => Promise<void> | void = () => undefined) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<unknown>, { immediate = false } = {}) => {
    setBusy(true);
    setError(null);
    try {
      if (!immediate) await nextFrame();
      await action();
      await onDone();
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
};
