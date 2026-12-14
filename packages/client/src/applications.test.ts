// @vitest-environment node
// (jsdom has no crypto.subtle)
import { deriveApplicationKeys, generateDek } from '@jobist/crypto';
import type { Application, ApplicationContent, CreateApplicationRequest, UpdateApplicationRequest } from '@jobist/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  canEdit,
  createApplication,
  deleteApplication,
  editedContent,
  findDuplicates,
  loadApplications,
  updateApplication,
} from './applications';
import { createApi } from './api';
import { today } from './history';

// The web app's API: the fake server answers on /api.
const api = createApi({ baseUrl: '/api' });

/** In-memory fake of GET, POST, PUT and DELETE /applications. */
const fakeServer = () => {
  const stored: Application[] = [];
  const handle = (url: string, init: RequestInit) => {
    const one = /^\/api\/applications\/(.+)$/.exec(url);
    if (one) {
      const index = stored.findIndex((a) => a.id === one[1]);
      if (index === -1) return new Response(JSON.stringify({ message: 'not_found' }), { status: 404 });
      if (init.method === 'DELETE') {
        stored.splice(index, 1);
        return new Response(null, { status: 204 });
      }
      const current = stored[index]!;
      const body = JSON.parse(init.body as string) as UpdateApplicationRequest;
      if (body.revision !== current.revision) return new Response(JSON.stringify({ message: 'revision_conflict' }), { status: 409 });
      const { revision: _, ...fields } = body;
      const updated: Application = { ...current, ...fields, revision: current.revision + 1, updatedAt: new Date().toISOString() };
      stored[index] = updated;
      return new Response(JSON.stringify(updated), { status: 200 });
    }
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
    await createApplication(api, session, keys, content);

    const sent = server.stored[0]!;
    expect(sent.keyVersion).toBe(1);
    expect(sent.urlIndex).not.toBeNull();
    expect(JSON.stringify(sent)).not.toContain('Acme');

    const rows = await loadApplications(api, keys);
    const statusHistory = [{ status: content.status, date: content.appliedAt ?? today() }];
    expect(rows).toEqual([{ application: sent, content: { ...content, statusHistory } }]);
  });

  it('sends no urlIndex without a URL', async () => {
    const { session, keys } = await setup();
    const { url: _, ...withoutUrl } = content;
    await createApplication(api, session, keys, withoutUrl);
    expect(server.stored[0]?.urlIndex).toBeNull();
  });

  it('returns null content for an application it cannot decrypt', async () => {
    const { session, keys } = await setup();
    await createApplication(api, session, keys, content);
    const other = await setup();

    const rows = await loadApplications(api, other.keys);
    expect(rows[0]?.content).toBeNull();
  });
});

describe('findDuplicates', () => {
  it('matches the same posting despite tracking parameters, case and fragments', async () => {
    const { session, keys } = await setup();
    const saved = await createApplication(api, session, keys, content);
    const other = await createApplication(api, session, keys, { ...content, url: 'https://jobs.example.com/999' });
    const rows = [saved, other];

    expect(findDuplicates(rows, 'https://JOBS.example.com/123/#apply')).toEqual([saved]);
    expect(findDuplicates(rows, 'https://jobs.example.com/456')).toEqual([]);
    expect(findDuplicates(rows, 'not a url')).toEqual([]);
  });
});

describe('updateApplication / deleteApplication', () => {
  it('sends the new version encrypted, with the revision it was read at', async () => {
    const { session, keys } = await setup();
    const row = await createApplication(api, session, keys, content);
    const updated = await updateApplication(api, session, keys, row, { ...content, status: 'interview', notes: 'Call on Monday' });

    expect(updated.application.revision).toBe(2);
    expect(JSON.stringify(server.stored[0])).not.toContain('Monday');
    expect(await loadApplications(api, keys)).toEqual([{ application: updated.application, content: updated.content }]);
    expect(updated.content?.notes).toBe('Call on Monday');
    expect(updated.content?.statusHistory?.map(({ status }) => status)).toEqual(['applied', 'interview']);
  });

  it('refuses to overwrite a newer revision', async () => {
    const { session, keys } = await setup();
    const row = await createApplication(api, session, keys, content);
    await updateApplication(api, session, keys, row, { ...content, status: 'interview' });
    await expect(updateApplication(api, session, keys, row, { ...content, status: 'offer' })).rejects.toMatchObject({
      status: 409,
      code: 'revision_conflict',
    });
  });

  it('deletes', async () => {
    const { session, keys } = await setup();
    const row = await createApplication(api, session, keys, content);
    await deleteApplication(api, row.application.id);
    expect(server.stored).toEqual([]);
  });
});

describe('editedContent', () => {
  it('replaces the edited fields, removes emptied ones, and keeps unknown ones', () => {
    const original = { ...content, location: 'Paris', contacts: ['Ada'] } as ApplicationContent;
    const edited = editedContent(original, { company: 'Acme', position: 'Lead', status: 'offer', location: undefined, salary: '60k' });
    expect(edited).toEqual({ ...content, position: 'Lead', status: 'offer', salary: '60k', contacts: ['Ada'] });
    expect('location' in edited).toBe(false);
  });

  it('may not rewrite content saved by a newer version', () => {
    expect(canEdit(content)).toBe(true);
    expect(canEdit({ ...content, v: content.v + 1 })).toBe(false);
  });
});
