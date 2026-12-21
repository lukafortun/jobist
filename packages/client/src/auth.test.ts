// @vitest-environment node
// (jsdom has no crypto.subtle)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { unwrapDek, deriveAccountKeys } from '@jobist/crypto';
import { ApiError, createApi } from './api';
import {
  changePassword,
  deleteAccount,
  formatRecoveryKey,
  login,
  parseRecoveryKey,
  recover,
  register,
  unlock,
  WrongPasswordError,
  WrongRecoveryKeyError,
  type Me,
} from './auth';

// The web app's API: the fake server answers on /api.
const api = createApi({ baseUrl: '/api' });

const fromB64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

interface Wrap { wrappedKey: string; iv: string; kdfSalt?: string; kdfParams?: unknown }
interface Account { userId: string; email: string; authKey: string; recoveryAuthKey: string; wraps: { password: Wrap; recovery: Wrap }; locale: string }

/** In-memory fake of the /auth endpoints, with weak Argon2 parameters to keep the tests fast. */
const fakeServer = () => {
  const accounts = new Map<string, Account>();
  /** When `true`, registration answers like a server with email verification on. */
  const state = { verificationOn: false };
  const kdfParams = { alg: 'argon2id', m: 1024, t: 1, p: 1 };
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  const fetch = vi.fn((url: string, init: RequestInit) => Promise.resolve(handle(url, init)));
  const handle = (url: string, init: RequestInit) => {
    const body = JSON.parse((init.body as string | undefined) ?? '{}') as Record<string, string>;
    const account = accounts.get(body.email ?? '');
    switch (url) {
      case '/api/auth/prelogin':
        return json(200, { kdfSalt: account?.wraps.password.kdfSalt ?? btoa('x'.repeat(16)), kdfParams });
      case '/api/auth/register': {
        const a = body as unknown as Account;
        if (accounts.has(a.email)) return json(409, { message: 'account_exists' });
        accounts.set(a.email, a);
        if (state.verificationOn) return json(202, { verificationSent: true });
        return json(201, { userId: a.userId, isAdmin: accounts.size === 1 });
      }
      // One account at a time in these tests: the session is the only one's.
      case '/api/auth/me': {
        const [a] = accounts.values();
        return json(200, { userId: a!.userId, email: a!.email, isAdmin: true, dekVersion: 1, wrap: a!.wraps.password });
      }
      case '/api/auth/change-password': {
        const [a] = accounts.values();
        if (a!.authKey !== body.authKey) return json(401, { message: 'invalid_credentials' });
        a!.authKey = body.newAuthKey!;
        a!.wraps.password = body.wrap as unknown as Wrap;
        return new Response(null, { status: 204 });
      }
      case '/api/auth/recovery':
        if (!account || account.recoveryAuthKey !== body.recoveryAuthKey) return json(401, { message: 'invalid_credentials' });
        return json(200, { recoveryToken: 'token', dekVersion: 1, wrap: account.wraps.recovery });
      case '/api/auth/recovery/complete': {
        const [a] = accounts.values();
        Object.assign(a!, { authKey: body.authKey, recoveryAuthKey: body.recoveryAuthKey, wraps: body.wraps });
        return new Response(null, { status: 204 });
      }
      case '/api/auth/delete-account': {
        const owner = [...accounts.values()].find((a) => a.authKey === body.authKey);
        if (!owner) return json(401, { message: 'invalid_credentials' });
        accounts.delete(owner.email);
        return new Response(null, { status: 204 });
      }
      case '/api/auth/login':
        if (!account || account.authKey !== body.authKey) return json(401, { message: 'invalid_credentials' });
        return json(200, { userId: account.userId, dekVersion: 1, wrap: account.wraps.password });
    }
    return json(404, { message: 'not_found' });
  };
  return {
    accounts,
    fetch,
    get verificationOn() {
      return state.verificationOn;
    },
    set verificationOn(value: boolean) {
      state.verificationOn = value;
    },
  };
};

let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  vi.stubGlobal('fetch', server.fetch);
});
afterEach(() => vi.unstubAllGlobals());

/** Registers on a server without email verification: the account is created and logged in. */
const registerCreated = async (email: string, password: string) => {
  const result = await register(api, email, password, 'en');
  if (result.kind !== 'created') throw new Error(`expected a created account, got ${result.kind}`);
  return result;
};

describe('register', () => {
  it('sends well-formed keys and wraps, then opens a session', async () => {
    const { session, isAdmin, recoveryKey } = await registerCreated('a@example.com', 'correct horse battery');
    const account = server.accounts.get('a@example.com')!;

    expect(isAdmin).toBe(true);
    expect(account.userId).toMatch(/^[0-9a-f-]{36}$/);
    expect(fromB64(account.authKey)).toHaveLength(32);
    expect(fromB64(account.recoveryAuthKey)).toHaveLength(32);
    expect(fromB64(account.wraps.password.wrappedKey)).toHaveLength(48);
    expect(fromB64(account.wraps.password.kdfSalt!)).toHaveLength(16);
    expect(session.userId).toBe(account.userId);
    expect(session.dek).toHaveLength(32);

    // The recovery key unlocks the same DEK, and matches the recoveryAuthKey sent to the server.
    const recovery = await deriveAccountKeys(parseRecoveryKey(recoveryKey)!);
    expect(btoa(String.fromCharCode(...recovery.authKey))).toBe(account.recoveryAuthKey);
    const { wrappedKey, iv } = account.wraps.recovery;
    expect(await unwrapDek(fromB64(wrappedKey), recovery.kek, fromB64(iv))).toEqual(session.dek);
  });

  it('does not log in when the server sends a verification email', async () => {
    server.verificationOn = true;
    const result = await register(api, 'a@example.com', 'correct horse battery', 'fr');

    expect(result.kind).toBe('verification-sent');
    expect(server.accounts.get('a@example.com')?.locale).toBe('fr');
    expect(parseRecoveryKey(result.recoveryKey)).not.toBeNull();
    expect(server.fetch.mock.calls.map(([url]) => url)).not.toContain('/api/auth/login');
  });

  it('reports an existing account', async () => {
    await register(api, 'a@example.com', 'correct horse battery', 'en');
    await expect(register(api, 'a@example.com', 'other password!', 'en')).rejects.toEqual(new ApiError(409, 'account_exists'));
  });
});

describe('login', () => {
  it('unlocks the same DEK as at registration', async () => {
    const registered = await registerCreated('a@example.com', 'correct horse battery');
    const session = await login(api, 'a@example.com', 'correct horse battery');
    expect(session.dek).toEqual(registered.session.dek);
  });

  it('rejects a wrong password', async () => {
    await register(api, 'a@example.com', 'correct horse battery', 'en');
    await expect(login(api, 'a@example.com', 'wrong password!!')).rejects.toMatchObject({ code: 'invalid_credentials' });
  });
});

describe('unlock', () => {
  const meOf = async () => {
    const { session } = await registerCreated('a@example.com', 'correct horse battery');
    const account = server.accounts.get('a@example.com')!;
    const me = { userId: account.userId, email: account.email, isAdmin: true, dekVersion: 1, wrap: account.wraps.password };
    return { session, me: me as Me };
  };

  it('unlocks the DEK with the password only, without any request', async () => {
    const { session, me } = await meOf();
    server.fetch.mockClear();
    expect((await unlock(me, 'correct horse battery')).dek).toEqual(session.dek);
    expect(server.fetch).not.toHaveBeenCalled();
  });

  it('rejects a wrong password', async () => {
    const { me } = await meOf();
    await expect(unlock(me, 'wrong password!!')).rejects.toBeInstanceOf(WrongPasswordError);
  });
});

describe('recovery key format', () => {
  it('round-trips, ignoring case, spaces and dashes', () => {
    const key = crypto.getRandomValues(new Uint8Array(32));
    const text = formatRecoveryKey(key);
    expect(text).toMatch(/^([0-9a-f]{4}-){15}[0-9a-f]{4}$/);
    expect(parseRecoveryKey(text.toUpperCase().replaceAll('-', ' '))).toEqual(key);
    expect(parseRecoveryKey('abcd')).toBeNull();
  });
});

describe('changePassword', () => {
  it('keeps the data key and the recovery key, and only the new password works', async () => {
    const { session, recoveryKey } = await registerCreated('a@example.com', 'correct horse battery');
    await changePassword(api, 'correct horse battery', 'new password!');

    expect((await login(api, 'a@example.com', 'new password!')).dek).toEqual(session.dek);
    await expect(login(api, 'a@example.com', 'correct horse battery')).rejects.toMatchObject({ code: 'invalid_credentials' });
    await recover(api, 'a@example.com', parseRecoveryKey(recoveryKey)!, 'third password!');
    expect((await login(api, 'a@example.com', 'third password!')).dek).toEqual(session.dek);
  });

  it('changes nothing with a wrong password', async () => {
    await registerCreated('a@example.com', 'correct horse battery');
    await expect(changePassword(api, 'wrong', 'new password!')).rejects.toBeInstanceOf(WrongPasswordError);
    expect(server.fetch.mock.calls.map(([url]) => url)).not.toContain('/api/auth/change-password');
  });
});

describe('recover', () => {
  it('unlocks the same data with a new password, and replaces the recovery key', async () => {
    const registered = await registerCreated('a@example.com', 'correct horse battery');
    const old = parseRecoveryKey(registered.recoveryKey)!;
    const { recoveryKey } = await recover(api, 'a@example.com', old, 'new password!');

    expect((await login(api, 'a@example.com', 'new password!')).dek).toEqual(registered.session.dek);
    expect(recoveryKey).not.toBe(registered.recoveryKey);
    await expect(recover(api, 'a@example.com', old, 'again!')).rejects.toBeInstanceOf(WrongRecoveryKeyError);
    await recover(api, 'a@example.com', parseRecoveryKey(recoveryKey)!, 'again!');
    expect((await login(api, 'a@example.com', 'again!')).dek).toEqual(registered.session.dek);

    // Neither the passwords nor the recovery keys ever reach the server.
    const sent = JSON.stringify(server.fetch.mock.calls);
    for (const secret of ['new password!', registered.recoveryKey, btoa(String.fromCharCode(...old))]) expect(sent).not.toContain(secret);
  });

  it('refuses the key of another account', async () => {
    await registerCreated('a@example.com', 'correct horse battery');
    const other = crypto.getRandomValues(new Uint8Array(32));
    await expect(recover(api, 'a@example.com', other, 'new password!')).rejects.toBeInstanceOf(WrongRecoveryKeyError);
  });
});

describe('deleteAccount', () => {
  it('needs the password again, and never sends it', async () => {
    await register(api, 'ada@example.com', 'correct horse', 'en');
    await expect(deleteAccount(api, 'ada@example.com', 'wrong')).rejects.toBeInstanceOf(WrongPasswordError);
    expect(server.accounts.size).toBe(1);

    await deleteAccount(api, 'ada@example.com', 'correct horse');
    expect(server.accounts.size).toBe(0);
    expect(JSON.stringify(server.fetch.mock.calls)).not.toContain('correct horse');
  });
});
