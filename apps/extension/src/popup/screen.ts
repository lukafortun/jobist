import type { Device } from '../lib/storage';
import { getState } from '../lib/vault';

/** The screens of the popup, one per state of the vault. */
export type Screen =
  | { name: 'loading' }
  | { name: 'connect' }
  | { name: 'login'; serverUrl: string }
  | { name: 'unlock'; device: Device }
  | { name: 'vault'; device: Device };

/** The screen for the vault's state: server chosen? logged in? unlocked? */
export const resolveScreen = async (): Promise<Screen> => {
  const { serverUrl, device, unlocked } = await getState();
  if (device) return unlocked ? { name: 'vault', device } : { name: 'unlock', device };
  if (serverUrl) return { name: 'login', serverUrl };
  return { name: 'connect' };
};
