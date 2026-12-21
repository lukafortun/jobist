/**
 * Registration and login flows, client side (zero-knowledge). Shared by the web app (session cookie) and the browser
 * extension (device token): the requests go through the {@link Api} given.
 *
 * - Password + salt → Argon2id master key → `authKey` (sent to the server) + KEK (stays here).
 * - Recovery key: 32 random bytes shown once to the user. Being high-entropy, it skips Argon2 and goes
 *   straight through HKDF ({@link deriveAccountKeys}) → `recoveryAuthKey` + recovery KEK.
 * - The DEK is generated here, and sent to the server only wrapped by both KEKs.
 */
import { deriveAccountKeys, deriveMasterKey, generateDek, unwrapDek, wrapDek, type KdfParams } from '@jobist/crypto';
import { ApiError, type Api } from './api';
import { fromB64, toB64 } from './b64';

/** Unlocked account. Kept across page reloads by `vault.ts`, as long as the browser is open. */
export interface Session {
  userId: string;
  email: string;
  dekVersion: number;
  /** Data encryption key, in clear. */
  dek: Uint8Array<ArrayBuffer>;
}

interface PreloginResponse {
  kdfSalt: string;
  kdfParams: KdfParams;
}
interface RegisterResponse {
  userId: string;
  isAdmin: boolean;
}
export interface PasswordWrap {
  wrappedKey: string;
  iv: string;
  kdfSalt: string;
  kdfParams: KdfParams;
}
interface LoginResponse {
  userId: string;
  dekVersion: number;
  wrap: PasswordWrap;
}

/** Account of the current server session (`GET /auth/me`), with what is needed to unlock its DEK. */
export interface Me {
  userId: string;
  email: string;
  isAdmin: boolean;
  dekVersion: number;
  wrap: PasswordWrap;
}

/** Thrown by {@link unlock} and {@link deleteAccount} when the password is wrong. */
export class WrongPasswordError extends Error {
  constructor() {
    super('wrong_password');
  }
}
const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

/** Formats a recovery key for display: 64 hex characters in groups of 4 (`ab12-cd34-…`). */
export const formatRecoveryKey = (key: Uint8Array) =>
  Array.from(key, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .replace(/(.{4})(?=.)/g, '$1-');

/** Parses a recovery key typed by the user (case, spaces and dashes ignored). Returns `null` if malformed. */
export const parseRecoveryKey = (input: string): Uint8Array<ArrayBuffer> | null => {
  const hex = input.replace(/[\s-]/g, '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hex)) return null;
  return Uint8Array.from({ length: 32 }, (_, i) => parseInt(hex.slice(2 * i, 2 * i + 2), 16));
};

const deriveFromPassword = async (password: string, salt: Uint8Array, kdfParams: KdfParams) => {
  const masterKey = await deriveMasterKey(password, salt, kdfParams);
  const keys = await deriveAccountKeys(masterKey);
  masterKey.fill(0);
  return keys;
};

/** Opens a session with an already derived `authKey`, then unlocks the DEK with the KEK. */
const openSession = async (api: Api, email: string, authKey: Uint8Array, kek: CryptoKey): Promise<Session> => {
  const res = await api.post<LoginResponse>('/auth/login', { email, authKey: toB64(authKey) });
  const dek = await unwrapDek(fromB64(res.wrap.wrappedKey), kek, fromB64(res.wrap.iv));
  return { userId: res.userId, email, dekVersion: res.dekVersion, dek };
};

/** Result of {@link register}. In both cases, `recoveryKey` must be shown to the user: it is never stored anywhere. */
export type RegisterResult =
  /** Account created and logged in (the server has no email configured). */
  | { kind: 'created'; session: Session; isAdmin: boolean; recoveryKey: string }
  /** Email verification is on: a link was sent, the account exists once it is opened. */
  | { kind: 'verification-sent'; recoveryKey: string };

/**
 * Creates the account, then logs in; or, if the server verifies emails, sends the verification link.
 *
 * @param locale - Language of that email, e.g. `fr`. The server falls back to English.
 */
export async function register(api: Api, email: string, password: string, locale: string): Promise<RegisterResult> {
  // Only the Argon2 parameters are reused: a new account gets its own random salt.
  const { kdfParams } = await api.post<PreloginResponse>('/auth/prelogin', { email });
  const kdfSalt = randomBytes(16);
  const { authKey, kek } = await deriveFromPassword(password, kdfSalt, kdfParams);

  const recoveryKey = randomBytes(32);
  const recovery = await deriveAccountKeys(recoveryKey);

  const dek = generateDek();
  const passwordWrap = await wrapDek(dek, kek);
  const recoveryWrap = await wrapDek(dek, recovery.kek);
  dek.fill(0);

  const res = await api.post<RegisterResponse | { verificationSent: true }>('/auth/register', {
    userId: crypto.randomUUID(),
    email,
    authKey: toB64(authKey),
    recoveryAuthKey: toB64(recovery.authKey),
    wraps: {
      password: { wrappedKey: toB64(passwordWrap.wrapped), iv: toB64(passwordWrap.iv), kdfSalt: toB64(kdfSalt), kdfParams },
      recovery: { wrappedKey: toB64(recoveryWrap.wrapped), iv: toB64(recoveryWrap.iv) },
    },
    locale,
  });

  if ('verificationSent' in res) return { kind: 'verification-sent', recoveryKey: formatRecoveryKey(recoveryKey) };

  const session = await openSession(api, email, authKey, kek);
  return { kind: 'created', session, isAdmin: res.isAdmin, recoveryKey: formatRecoveryKey(recoveryKey) };
}

/** Activates a pending account with the token of the link sent by email. */
export async function verifyEmail(api: Api, token: string): Promise<void> {
  await api.post<RegisterResponse>('/auth/verify-email', { token });
}

/** Returns the account of the current session or device. Throws an `ApiError` 401 if there is none. */
export const fetchMe = (api: Api) => api.get<Me>('/auth/me');

/**
 * Unlocks the DEK of an already logged-in account, with the password only. The check is local: the password is
 * right if it decrypts the password wrap (AES-GCM authenticates it). No request, no new session.
 *
 * @throws {@link WrongPasswordError} if the password is wrong.
 */
export async function unlock(me: Me, password: string): Promise<Session> {
  const { kek } = await deriveFromPassword(password, fromB64(me.wrap.kdfSalt), me.wrap.kdfParams);
  try {
    const dek = await unwrapDek(fromB64(me.wrap.wrappedKey), kek, fromB64(me.wrap.iv));
    return { userId: me.userId, email: me.email, dekVersion: me.dekVersion, dek };
  } catch {
    throw new WrongPasswordError();
  }
}

/** Logs in with email and password, and unlocks the DEK. */
export async function login(api: Api, email: string, password: string): Promise<Session> {
  const { kdfSalt, kdfParams } = await api.post<PreloginResponse>('/auth/prelogin', { email });
  const { authKey, kek } = await deriveFromPassword(password, fromB64(kdfSalt), kdfParams);
  return openSession(api, email, authKey, kek);
}

/** A device's link to an account (browser extension): its token is sent as `Authorization: Bearer`. */
export interface Device {
  deviceId: string;
  deviceToken: string;
}

/**
 * Logs in as a device (browser extension): like {@link login}, but the server issues a device token, valid until
 * revoked, instead of a session cookie. Unlocks the DEK.
 *
 * @param deviceName - Shown to the user to recognize the device, e.g. "Jobist for Firefox".
 */
export async function deviceLogin(
  api: Api,
  email: string,
  password: string,
  deviceName: string,
): Promise<{ session: Session; device: Device }> {
  const { kdfSalt, kdfParams } = await api.post<PreloginResponse>('/auth/prelogin', { email });
  const { authKey, kek } = await deriveFromPassword(password, fromB64(kdfSalt), kdfParams);
  const res = await api.post<LoginResponse & Device>('/auth/device-login', {
    email,
    authKey: toB64(authKey),
    deviceName,
  });
  const dek = await unwrapDek(fromB64(res.wrap.wrappedKey), kek, fromB64(res.wrap.iv));
  return {
    session: { userId: res.userId, email, dekVersion: res.dekVersion, dek },
    device: { deviceId: res.deviceId, deviceToken: res.deviceToken },
  };
}

/**
 * Deletes the account and everything it owns on the server, permanently. Asks for the password again: the server
 * checks the key derived from it, not only the session.
 *
 * @throws {@link WrongPasswordError} if the password is wrong.
 */
export async function deleteAccount(api: Api, email: string, password: string): Promise<void> {
  const { kdfSalt, kdfParams } = await api.post<PreloginResponse>('/auth/prelogin', { email });
  const { authKey } = await deriveFromPassword(password, fromB64(kdfSalt), kdfParams);
  try {
    await api.post<undefined>('/auth/delete-account', { authKey: toB64(authKey) });
  } catch (e) {
    throw e instanceof ApiError && e.code === 'invalid_credentials' ? new WrongPasswordError() : e;
  }
}

/**
 * Ends the session on the server (the cookie is cleared, or the device token revoked) and erases the DEK from memory.
 * The local state must be dropped even if the request fails: a server session then simply expires.
 */
export async function logout(api: Api, session?: Session): Promise<void> {
  session?.dek.fill(0);
  await api.post<undefined>('/auth/logout', {});
}
