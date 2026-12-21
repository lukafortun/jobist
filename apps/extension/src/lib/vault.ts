/**
 * The vault, from the extension: connect to a server, log in (which registers this browser as a device), unlock with
 * the password, lock, log out; and read or add applications, encrypted here like in the web app.
 */
import {
  ApiError,
  createApi,
  createApplication,
  deviceLogin,
  editedContent,
  fetchMe,
  findByUrl as findByUrlOnServer,
  unlock as unlockDek,
  updateApplication,
  WrongPasswordError,
  type Api,
  type DecryptedRow,
} from '@jobist/client';
import { deriveApplicationKeys } from '@jobist/crypto';
import { APPLICATION_CONTENT_VERSION, type ApplicationContent, type ApplicationStatus } from '@jobist/shared';
import { browserName, ext } from './ext';
import {
  clearDevice,
  getDevice,
  getServerUrl,
  getUnlocked,
  lock as lockStorage,
  setDevice,
  setServerUrl,
  setUnlocked,
  type Device,
} from './storage';
import { unwatchSite, watchSite } from './theme';

/** The API of a server, before logging in (no credential), or as this device (its token, never cookies). */
const serverApi = (serverUrl: string, deviceToken?: string) =>
  createApi({ baseUrl: `${serverUrl}/api`, credentials: 'omit', ...(deviceToken !== undefined && { deviceToken }) });

/** Failures the popup explains to the user. */
export class VaultError extends Error {
  constructor(
    readonly code:
      | 'invalid_server_url'
      | 'permission_denied'
      | 'not_a_jobist_server'
      | 'server_unreachable'
      | 'not_connected'
      | 'not_logged_in'
      | 'locked'
      | 'wrong_password'
      | 'logged_out',
  ) {
    super(code);
  }
}

/** What the popup needs to pick its screen. */
export interface VaultState {
  serverUrl: string | null;
  device: Device | null;
  unlocked: boolean;
}

export const getState = async (): Promise<VaultState> => {
  await finishPendingConnection();
  const [serverUrl, device, unlocked] = await Promise.all([getServerUrl(), getDevice(), getUnlocked()]);
  return { serverUrl, device, unlocked: unlocked !== null };
};

const isLocalHost = (hostname: string) => hostname === 'localhost' || hostname === '127.0.0.1';

/**
 * The address of a server, from what the user typed: "jobist.example.com", "https://jobist.example.com/app"… → its
 * origin. HTTPS only, except on this computer (localhost), since session data travels in the clear otherwise. Without
 * a scheme: HTTPS, but HTTP for this computer, where a local stack rarely has a certificate.
 */
export const normalizeServerUrl = (input: string): string => {
  const text = input.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
    if (!/^[a-z]+:\/\//i.test(text) && isLocalHost(url.hostname)) url = new URL(`http://${text}`);
  } catch {
    throw new VaultError('invalid_server_url');
  }
  const local = isLocalHost(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new VaultError('invalid_server_url');
  return url.origin;
};

/**
 * The host permission that covers a server. Match patterns take no port (Firefox rejects one, and a pattern covers every
 * port of its host): http://localhost:8080 → http://localhost/*.
 */
export const originPattern = (serverUrl: string) => {
  const url = new URL(serverUrl);
  return `${url.protocol}//${url.hostname}/*`;
};

/**
 * Connects the extension to a server: asks the user for access to its host, and checks it is a Jobist server. Logging
 * in comes next.
 *
 * Must be called right in the click (or submit) handler, before anything is awaited: browsers only allow asking for a
 * permission while handling a user's action, and Firefox no longer considers it one after an await.
 */
export async function connect(input: string): Promise<string> {
  const serverUrl = normalizeServerUrl(input);
  // Firefox closes the popup when it shows the permission prompt, which stops this function: the address is saved as
  // pending first (not awaited, to keep the click going on), and the next opening of the popup finishes the job.
  void ext.storage.local.set({ pendingServerUrl: serverUrl });
  if (!(await ext.permissions.request({ origins: [originPattern(serverUrl)] }))) {
    await ext.storage.local.remove('pendingServerUrl');
    throw new VaultError('permission_denied');
  }
  await checkAndSaveServer(serverUrl);
  return serverUrl;
}

/** Checks that a Jobist server answers at this address, then keeps it as the extension's server. */
const checkAndSaveServer = async (serverUrl: string) => {
  try {
    const config = await serverApi(serverUrl).get<{ version?: unknown }>('/config');
    if (typeof config.version !== 'string') throw new VaultError('not_a_jobist_server');
  } catch (e) {
    await ext.storage.local.remove('pendingServerUrl');
    if (e instanceof ApiError || e instanceof SyntaxError) throw new VaultError('not_a_jobist_server');
    // fetch fails with a TypeError when nothing answers: wrong address, or https:// on a server that only speaks http.
    if (e instanceof TypeError) throw new VaultError('server_unreachable');
    throw e;
  }
  await setServerUrl(serverUrl);
  await watchSite(originPattern(serverUrl));
  await ext.storage.local.remove('pendingServerUrl');
};

/**
 * Finishes a connection that the closing of the popup interrupted (see {@link connect}): if the user granted access to
 * the pending server in the meantime, checks it and keeps it. Errors are left for a new attempt.
 */
const finishPendingConnection = async () => {
  const { pendingServerUrl } = await ext.storage.local.get('pendingServerUrl');
  if (typeof pendingServerUrl !== 'string') return;
  if (!(await ext.permissions.contains({ origins: [originPattern(pendingServerUrl)] }))) return;
  await checkAndSaveServer(pendingServerUrl).catch(() => undefined);
};

/** Forgets the server (and any device of it), to connect to another one. */
export async function disconnect(): Promise<void> {
  await logout();
  await unwatchSite();
  await ext.storage.local.remove('serverUrl');
}

/** Logs in: registers this browser as a device of the account, and unlocks the vault. */
export async function login(email: string, password: string): Promise<void> {
  const serverUrl = await getServerUrl();
  if (serverUrl === null) throw new VaultError('not_connected');
  const { session, device } = await deviceLogin(serverApi(serverUrl), email, password, `Jobist for ${browserName()}`);
  await setDevice({ serverUrl, ...device, userId: session.userId, email });
  await setUnlocked(session);
}

/**
 * Calls the API as the device. When the server no longer accepts the token (logged out from elsewhere, account
 * recovered), forgets it: the user has to log in again.
 */
const asDevice = async <T>(fn: (api: Api) => Promise<T>): Promise<T> => {
  const device = await getDevice();
  if (!device) throw new VaultError('not_logged_in');
  try {
    return await fn(serverApi(device.serverUrl, device.deviceToken));
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      await clearDevice();
      throw new VaultError('logged_out');
    }
    throw e;
  }
};

/** Unlocks the vault with the password, on a device already logged in. */
export async function unlock(password: string): Promise<void> {
  const me = await asDevice(fetchMe);
  try {
    await setUnlocked(await unlockDek(me, password));
  } catch (e) {
    if (e instanceof WrongPasswordError) throw new VaultError('wrong_password');
    throw e;
  }
}

/** Locks the vault: the data key is erased from memory; unlocking needs the password again. */
export const lock = () => lockStorage();

/** Logs out: the device token is revoked on the server, then forgotten here, with the data key. */
export async function logout(): Promise<void> {
  const device = await getDevice();
  if (device) {
    await serverApi(device.serverUrl, device.deviceToken)
      .post('/auth/logout')
      .catch(() => undefined);
  }
  await clearDevice();
}

const applicationKeys = async () => {
  const unlocked = await getUnlocked();
  if (!unlocked) throw new VaultError('locked');
  return { ...unlocked, keys: await deriveApplicationKeys(unlocked.dek) };
};

/**
 * Applications already saved for a URL, decrypted. Asks the server by URL index: it never learns the URL.
 */
export async function findByUrl(url: string): Promise<DecryptedRow[]> {
  const { keys } = await applicationKeys();
  return asDevice((api) => findByUrlOnServer(api, keys, url));
}

/** Adds an application: encrypted here, then sent. */
export async function addApplication(fields: Omit<ApplicationContent, 'v'>): Promise<void> {
  const { keys, dekVersion } = await applicationKeys();
  const content: ApplicationContent = { v: APPLICATION_CONTENT_VERSION, ...fields };
  await asDevice((api) => createApplication(api, { dekVersion }, keys, content));
}

/** What the extension can change in a saved application; `undefined` removes the date or the notes. */
export interface SavedChanges {
  status: ApplicationStatus;
  appliedAt: string | undefined;
  notes: string | undefined;
}

/**
 * Changes a saved application. What is not in {@link SavedChanges} is kept as is.
 * Refused with 409 `revision_conflict` if it was changed elsewhere since it was read.
 */
export async function updateSaved(row: DecryptedRow, changes: SavedChanges): Promise<DecryptedRow> {
  const { keys, dekVersion } = await applicationKeys();
  const { company, position } = row.content;
  const content = editedContent(row.content, { company, position, ...changes });
  return asDevice((api) => updateApplication(api, { dekVersion }, keys, row, content));
}
