/**
 * Where the extension keeps its secrets.
 *
 * - `storage.local` (on disk, kept across restarts): the server's address, and the device token. The token opens the
 *   account's encrypted data only: without the password, it does not give access to their content. Logging out
 *   revokes it on the server. The theme is there too (theme.ts).
 * - `storage.session` (in memory only, gone when the browser closes): the data key, in clear, while the vault is
 *   unlocked. Like the web app, it locks itself after IDLE_TIMEOUT_MS without use. Content scripts cannot read either.
 */
import { fromB64, toB64 } from '@jobist/client';
import { ext } from './ext';

/** The vault locks itself after this long without being used. */
export const IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000;

/** The device's link to an account, from a device login. */
export interface Device {
  /** The server's address, e.g. https://jobist.example.com (the API is under /api). */
  serverUrl: string;
  deviceId: string;
  deviceToken: string;
  userId: string;
  email: string;
}

/** The unlocked vault. */
export interface Unlocked {
  dekVersion: number;
  dek: Uint8Array<ArrayBuffer>;
}

interface StoredUnlocked {
  dekVersion: number;
  dek: string;
  lastUsedAt: number;
}

export const getServerUrl = async (): Promise<string | null> => {
  const { serverUrl } = await ext.storage.local.get('serverUrl');
  return typeof serverUrl === 'string' ? serverUrl : null;
};

export const setServerUrl = (serverUrl: string) => ext.storage.local.set({ serverUrl });

export const getDevice = async (): Promise<Device | null> => {
  const { device } = await ext.storage.local.get('device');
  return (device as Device | undefined) ?? null;
};

export const setDevice = (device: Device) => ext.storage.local.set({ device });

/** Forgets the device (and locks the vault): after a logout, or when the server no longer accepts the token. */
export const clearDevice = async () => {
  await ext.storage.local.remove('device');
  await lock();
};

/** The data key, if the vault is unlocked and was used within IDLE_TIMEOUT_MS; using it pushes the deadline back. */
export const getUnlocked = async (now = Date.now()): Promise<Unlocked | null> => {
  const { unlocked } = await ext.storage.session.get('unlocked');
  const stored = unlocked as StoredUnlocked | undefined;
  if (!stored) return null;
  if (now - stored.lastUsedAt > IDLE_TIMEOUT_MS) {
    await lock();
    return null;
  }
  await ext.storage.session.set({ unlocked: { ...stored, lastUsedAt: now } });
  return { dekVersion: stored.dekVersion, dek: fromB64(stored.dek) };
};

export const setUnlocked = ({ dekVersion, dek }: Unlocked, now = Date.now()) =>
  ext.storage.session.set({ unlocked: { dekVersion, dek: toB64(dek), lastUsedAt: now } satisfies StoredUnlocked });

/** Locks the vault: the data key is erased; the device stays logged in. */
export const lock = () => ext.storage.session.remove('unlocked');
