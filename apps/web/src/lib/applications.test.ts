// @vitest-environment node
// (jsdom has no crypto.subtle)
import { deriveApplicationKeys, generateDek } from '@jobist/crypto';
import type { Application, ApplicationContent, CreateApplicationRequest } from '@jobist/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApplication, findDuplicates, loadApplications } from './applications';

/** In-memory fake of GET and POST /applications. */
const fakeServer = () => {
  const stored: Application[] = [];
  const handle = (url: string, init: RequestInit) => {
    if (url !== '/api/applications') return new Response(null, { status: 404 });
    if (init.method === 'POST') {
      const body = JSON.parse(init.body as string) as CreateApplicationRequest;
      const now = new Date().toISOString();
      const application: Application = { ...body, revision: 1, createdAt: now, updatedAt: now };
      stored.unshift(application);
      return new Response(JSON.stringify(application), { status: 201 });
    }
    return new Response(JSON.stringify(stored), { status: 200 });
  };
  return { stored, fetch: vi.fn((url: string, init: RequestInit) => Promise.resolve(handle(url, init))) };
};

const content: ApplicationContent = {
  v: 1,
  company: 'Acme',
  position: 'Backend developer',
  status: 'applied',
  url: 'https://jobs.example.com/123?utm_source=linkedin',
};

let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  vi.stubGlobal('fetch', server.fetch);
});
afterEach(() => vi.unstubAllGlobals());

const setup = async () => {
  const dek = generateDek();
  const session = { userId: 'u1', email: 'a@example.com', dekVersion: 1, dek };
  return { session, keys: await deriveApplicationKeys(dek) };
};

describe('createApplication / loadApplications', () => {
  it('sends only the encrypted envelope, and decrypts it back', async () => {
    const { session, keys } = await setup();
    await createApplication(session, keys, content);

    const sent = server.stored[0]!;
    expect(sent.keyVersion).toBe(1);
    expect(sent.urlIndex).not.toBeNull();
    expect(JSON.stringify(sent)).not.toContain('Acme');

    const rows = await loadApplications(keys);
    expect(rows).toEqual([{ application: sent, content }]);
  });

  it('sends no urlIndex without a URL', async () => {
    const { session, keys } = await setup();
    const { url: _, ...withoutUrl } = content;
    await createApplication(session, keys, withoutUrl);
    expect(server.stored[0]?.urlIndex).toBeNull();
  });

  it('returns null content for an application it cannot decrypt', async () => {
    const { session, keys } = await setup();
    await createApplication(session, keys, content);
    const other = await setup();

    const rows = await loadApplications(other.keys);
    expect(rows[0]?.content).toBeNull();
  });
});

describe('findDuplicates', () => {
  it('matches the same posting despite tracking parameters, case and fragments', async () => {
    const { session, keys } = await setup();
    const saved = await createApplication(session, keys, content);
    const other = await createApplication(session, keys, { ...content, url: 'https://jobs.example.com/999' });
    const rows = [saved, other];

    expect(findDuplicates(rows, 'https://JOBS.example.com/123/#apply')).toEqual([saved]);
    expect(findDuplicates(rows, 'https://jobs.example.com/456')).toEqual([]);
    expect(findDuplicates(rows, 'not a url')).toEqual([]);
  });
});
