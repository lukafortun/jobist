// @vitest-environment node
// (jsdom has no crypto.subtle)
import {
  decryptApplication,
  deriveAccountKeys,
  deriveApplicationKeys,
  deriveMasterKey,
  generateDek,
  wrapDek,
} from '@jobist/crypto';
import type { Application } from '@jobist/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeChromeState } from '../test-chrome';
import { fromB64, toB64 } from '@jobist/client';
import { IDLE_TIMEOUT_MS } from './storage';
import {
  addApplication,
  connect,
  originPattern,
  findByUrl,
  getState,
  lock,
  login,
  logout,
  normalizeServerUrl,
  unlock,
  updateSaved,
  VaultError,
} from './vault';

const SERVER = 'https://jobist.example.com';
const EMAIL = 'ada@example.com';
const PASSWORD = 'Correct horse 42!';
// Light Argon2 parameters: the real ones (64 MiB) are too slow for tests.
const kdfParams = { alg: 'argon2id', m: 1024, t: 1, p: 1 } as const;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** A fake Jobist server: one account, device tokens, and the applications API. */
const fakeServer = async () => {
  const kdfSalt = crypto.getRandomValues(new Uint8Array(16));
  const keys = await deriveAccountKeys(await deriveMasterKey(PASSWORD, kdfSalt, kdfParams));
  const dek = generateDek();
  const wrapped = await wrapDek(dek, keys.kek);
  const wrap = { wrappedKey: toB64(wrapped.wrapped), iv: toB64(wrapped.iv), kdfSalt: toB64(kdfSalt), kdfParams };
  const authKey = toB64(keys.authKey);
  const tokens = new Set<string>();
  const applications: Application[] = [];

  const handle = (url: string, init: RequestInit = {}) => {
    const path = url.replace(`${SERVER}/api`, '');
    const body = init.body ? (JSON.parse(init.body as string) as Record<string, unknown>) : {};
    const token = (init.headers as Record<string, string> | undefined)?.Authorization?.replace('Bearer ', '');
    if (path === '/config') return json({ version: '0.2.0-alpha.1', emailVerification: false });
    if (path === '/auth/prelogin') return json({ kdfSalt: wrap.kdfSalt, kdfParams });
    if (path === '/auth/device-login') {
      if (body.authKey !== authKey) return json({ message: 'invalid_credentials' }, 401);
      const deviceToken = `token-${String(tokens.size)}`;
      tokens.add(deviceToken);
      return json({ deviceId: 'device-1', deviceToken, userId: 'user-1', dekVersion: 1, wrap }, 201);
    }
    if (token === undefined || !tokens.has(token)) return json({ message: 'unauthenticated' }, 401);
    if (path === '/auth/me') return json({ userId: 'user-1', email: EMAIL, dekVersion: 1, wrap });
    if (path === '/auth/logout') {
      tokens.delete(token);
      return new Response(null, { status: 204 });
    }
    if (path.startsWith('/applications') && init.method === 'POST') {
      applications.push({ ...(body as unknown as Application), revision: 1, createdAt: '', updatedAt: '' });
      return json(applications.at(-1), 201);
    }
    if (path.startsWith('/applications/') && init.method === 'PUT') {
      const stored = applications.find((a) => path === `/applications/${a.id}`);
      if (!stored) return json({ message: 'not_found' }, 404);
      if (stored.revision !== body.revision) return json({ message: 'revision_conflict' }, 409);
      Object.assign(stored, body, { revision: stored.revision + 1 });
      return json(stored);
    }
    if (path.startsWith('/applications')) {
      const index = new URL(`http://x${path}`).searchParams.get('urlIndex');
      return json(applications.filter((a) => index === null || a.urlIndex === index));
    }
    return json({ message: 'not_found' }, 404);
  };
  const fetch = vi.fn((url: string, init?: RequestInit) => Promise.resolve(handle(url, init)));
  return { fetch, tokens, applications, dek };
};

let server: Awaited<ReturnType<typeof fakeServer>>;
beforeEach(async () => {
  server = await fakeServer();
  vi.stubGlobal('fetch', server.fetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const connectAndLogIn = async () => {
  await connect('jobist.example.com');
  await login(EMAIL, PASSWORD);
};

describe('normalizeServerUrl', () => {
  it('keeps the origin, HTTPS by default, HTTP only on this computer', () => {
    expect(normalizeServerUrl('jobist.example.com')).toBe(SERVER);
    expect(normalizeServerUrl(' https://jobist.example.com/app/saved ')).toBe(SERVER);
    expect(normalizeServerUrl('http://localhost:8080/')).toBe('http://localhost:8080');
    // This computer: HTTP when no scheme is typed, HTTPS when asked for.
    expect(normalizeServerUrl('localhost:8080')).toBe('http://localhost:8080');
    expect(normalizeServerUrl('127.0.0.1:8080/app')).toBe('http://127.0.0.1:8080');
    expect(normalizeServerUrl('https://localhost:8443')).toBe('https://localhost:8443');
    expect(() => normalizeServerUrl('http://jobist.example.com')).toThrow(VaultError);
    expect(() => normalizeServerUrl('not a url at all')).toThrow(VaultError);
  });
});

describe('connect', () => {
  it('asks for access to the server only, and checks it is a Jobist', async () => {
    expect(await connect('jobist.example.com/app')).toBe(SERVER);
    expect(fakeChromeState().requestedOrigins).toEqual([`${SERVER}/*`]);
    expect((await getState()).serverUrl).toBe(SERVER);
  });

  it('asks for the host without its port, which match patterns do not take', () => {
    expect(originPattern('http://localhost:8080')).toBe('http://localhost/*');
    expect(originPattern('https://jobist.example.com:8443')).toBe('https://jobist.example.com/*');
  });

  it('asks for the permission before anything else, while the click is still going on', async () => {
    const order: string[] = [];
    const request = fakeChromeState();
    const fetch = server.fetch.getMockImplementation();
    server.fetch.mockImplementation((url: string, init?: RequestInit) => {
      order.push('fetch');
      return fetch!(url, init);
    });
    const origins = request.requestedOrigins;
    const push = origins.push.bind(origins);
    origins.push = (...items: string[]) => {
      order.push('permission');
      return push(...items);
    };
    await connect(SERVER);
    expect(order[0]).toBe('permission');
  });

  it('finishes, at the next opening, a connection interrupted by the popup closing (Firefox)', async () => {
    // The popup closed while the permission prompt was shown: the address is pending, the permission granted.
    fakeChromeState().local.set('pendingServerUrl', SERVER);
    fakeChromeState().granted.push(`${SERVER}/*`);
    expect((await getState()).serverUrl).toBe(SERVER);
    expect(fakeChromeState().local.has('pendingServerUrl')).toBe(false);
  });

  it('does not keep a pending server whose access was not granted', async () => {
    fakeChromeState().local.set('pendingServerUrl', SERVER);
    expect((await getState()).serverUrl).toBeNull();
  });

  it('says when nothing answers, e.g. https:// on a server that only speaks http', async () => {
    server.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(connect('https://localhost:8080')).rejects.toMatchObject({ code: 'server_unreachable' });
    expect((await getState()).serverUrl).toBeNull();
  });

  it('stops when the user refuses the access', async () => {
    fakeChromeState().grant = false;
    await expect(connect(SERVER)).rejects.toMatchObject({ code: 'permission_denied' });
    expect((await getState()).serverUrl).toBeNull();
  });
});

describe('login, lock, unlock, logout', () => {
  it('logs in as a device, keeping the token on disk and the data key in memory only', async () => {
    await connectAndLogIn();
    const state = await getState();
    expect(state.device).toMatchObject({ serverUrl: SERVER, deviceToken: 'token-0', email: EMAIL });
    expect(state.unlocked).toBe(true);
    // The data key is in session storage (memory), never in local storage (disk).
    expect(JSON.stringify([...fakeChromeState().local.values()])).not.toContain(toB64(server.dek));
    expect(JSON.stringify([...fakeChromeState().session.values()])).toContain(toB64(server.dek));
    // The password never reaches the server.
    expect(JSON.stringify(server.fetch.mock.calls)).not.toContain(PASSWORD);
  });

  it('refuses a wrong password', async () => {
    await connect(SERVER);
    await expect(login(EMAIL, 'wrong password')).rejects.toMatchObject({ code: 'invalid_credentials' });
    expect((await getState()).device).toBeNull();
  });

  it('locks, then unlocks with the password only', async () => {
    await connectAndLogIn();
    await lock();
    expect(await getState()).toMatchObject({ unlocked: false, device: { email: EMAIL } });
    await expect(unlock('wrong password')).rejects.toMatchObject({ code: 'wrong_password' });
    await unlock(PASSWORD);
    expect((await getState()).unlocked).toBe(true);
  });

  it('locks itself after a while without use', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      await connectAndLogIn();
      vi.setSystemTime(Date.now() + IDLE_TIMEOUT_MS + 1000);
      expect((await getState()).unlocked).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('logs out: the token is revoked on the server and forgotten here', async () => {
    await connectAndLogIn();
    await logout();
    expect(server.tokens.size).toBe(0);
    expect(await getState()).toMatchObject({ serverUrl: SERVER, device: null, unlocked: false });
  });

  it('forgets a token the server no longer accepts', async () => {
    await connectAndLogIn();
    await lock();
    server.tokens.clear();
    await expect(unlock(PASSWORD)).rejects.toMatchObject({ code: 'logged_out' });
    expect((await getState()).device).toBeNull();
  });
});

describe('applications', () => {
  const posting = 'https://www.hellowork.com/emploi/offre/1.html?utm_source=x';

  it('adds a posting encrypted, and finds it back by its URL', async () => {
    await connectAndLogIn();
    expect(await findByUrl(posting)).toEqual([]);

    await addApplication({ company: 'Sirius Tech', position: 'Backend Node.js', status: 'saved', url: posting });
    const [sent] = server.applications;
    expect(JSON.stringify(sent)).not.toContain('Sirius');
    const content = await decryptApplication(await deriveApplicationKeys(server.dek), sent!.id, 1, {
      ciphertext: fromB64(sent!.ciphertext),
      iv: fromB64(sent!.iv),
    });
    expect(content).toMatchObject({ company: 'Sirius Tech', url: posting });

    // Same posting, URL tracking parameters aside.
    expect(await findByUrl('https://www.hellowork.com/emploi/offre/1.html')).toMatchObject([
      { content: { company: 'Sirius Tech' } },
    ]);
  });

  it('updates the status, the date and the notes, keeps the rest, and creates nothing', async () => {
    await connectAndLogIn();
    await addApplication({ company: 'Sirius Tech', position: 'Backend', status: 'saved', url: posting, salary: '45k€' });
    const [row] = await findByUrl(posting);

    const updated = await updateSaved(row!, { status: 'applied', appliedAt: '2026-01-15', notes: 'Ask for Ada.' });
    expect(server.applications).toHaveLength(1);
    expect(updated.application.revision).toBe(2);
    const [stored] = await findByUrl(posting);
    expect(stored!.content).toEqual(updated.content);
    expect(stored!.content).toMatchObject({ company: 'Sirius Tech', salary: '45k€', status: 'applied', appliedAt: '2026-01-15', notes: 'Ask for Ada.' });
    expect(stored!.content.statusHistory?.map(({ status }) => status)).toEqual(['saved', 'applied']);

    const emptied = await updateSaved(updated, { status: 'saved', appliedAt: undefined, notes: undefined });
    expect(emptied.content).not.toHaveProperty('appliedAt');
    expect(emptied.content).not.toHaveProperty('notes');
  });

  it('does not overwrite a change made elsewhere', async () => {
    await connectAndLogIn();
    await addApplication({ company: 'Sirius Tech', position: 'Backend', status: 'saved', url: posting });
    const [row] = await findByUrl(posting);
    await updateSaved(row!, { status: 'interview', appliedAt: undefined, notes: undefined });
    await expect(updateSaved(row!, { status: 'applied', appliedAt: undefined, notes: undefined })).rejects.toMatchObject({ code: 'revision_conflict' });
  });

  it('needs the vault unlocked', async () => {
    await connectAndLogIn();
    await lock();
    await expect(findByUrl(posting)).rejects.toMatchObject({ code: 'locked' });
  });
});
