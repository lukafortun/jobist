import { useSyncExternalStore } from 'react';

/** The small-screen layout: bottom bar, cards instead of the table. The same width as in vault.css. */
const QUERY = '(max-width: 900px)';

const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', onChange);
  return () => {
    media.removeEventListener('change', onChange);
  };
};

/** Whether the screen is small, for what CSS alone cannot change (another list, not another look). */
export const useSmallScreen = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
