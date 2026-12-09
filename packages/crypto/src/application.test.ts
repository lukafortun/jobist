import { randomUUID } from 'node:crypto';
import type { ApplicationContent } from '@jobist/shared';
import { describe, expect, it } from 'vitest';
import {
  computeUrlIndex,
  decryptApplication,
  deriveApplicationKeys,
  encryptApplication,
  normalizeUrl,
} from './application';
import { generateDek } from './index';

const content: ApplicationContent = {
  v: 1,
  company: 'Acme',
  position: 'Backend developer',
  status: 'applied',
  url: 'https://jobs.example.com/123',
  notes: 'Café ☕ — accents and emoji survive.',
};

const newKeys = () => deriveApplicationKeys(generateDek());

describe('encryptApplication / decryptApplication', () => {
  it('round-trips the content', async () => {
    const keys = await newKeys();
    const id = randomUUID();
    const encrypted = await encryptApplication(keys, id, 1, content);
    expect(await decryptApplication(keys, id, 1, encrypted)).toEqual(content);
  });

  it('uses a fresh IV every time', async () => {
    const keys = await newKeys();
    const id = randomUUID();
    const a = await encryptApplication(keys, id, 1, content);
    const b = await encryptApplication(keys, id, 1, content);
    expect(a.iv).not.toEqual(b.iv);
    expect(a.ciphertext).not.toEqual(b.ciphertext);
  });

  it('fails with another DEK', async () => {
    const id = randomUUID();
    const encrypted = await encryptApplication(await newKeys(), id, 1, content);
    await expect(decryptApplication(await newKeys(), id, 1, encrypted)).rejects.toThrow();
  });

  it('is bound to the application ID and key version', async () => {
    const keys = await newKeys();
    const id = randomUUID();
    const encrypted = await encryptApplication(keys, id, 1, content);
    await expect(decryptApplication(keys, randomUUID(), 1, encrypted)).rejects.toThrow();
    await expect(decryptApplication(keys, id, 2, encrypted)).rejects.toThrow();
  });

  it('refuses invalid content', async () => {
    const keys = await newKeys();
    const invalid = { ...content, status: 'ghosted' } as unknown as ApplicationContent;
    await expect(encryptApplication(keys, randomUUID(), 1, invalid)).rejects.toThrow('invalid_content');
  });

  it('refuses content over the size limit', async () => {
    const keys = await newKeys();
    // Unknown properties are allowed by the schema, so only the size check stops this one.
    const huge = { ...content, extra: 'x'.repeat(70_000) } as ApplicationContent;
    await expect(encryptApplication(keys, randomUUID(), 1, huge)).rejects.toThrow('content_too_large');
  });
});

describe('normalizeUrl', () => {
  it.each([
    ['https://Jobs.Example.com/123', 'https://jobs.example.com/123'],
    ['https://jobs.example.com/123/', 'https://jobs.example.com/123'],
    ['https://jobs.example.com/123#apply', 'https://jobs.example.com/123'],
    ['https://jobs.example.com/123?utm_source=x&id=4&fbclid=y', 'https://jobs.example.com/123?id=4'],
    ['https://jobs.example.com/123?b=2&a=1', 'https://jobs.example.com/123?a=1&b=2'],
    ['  https://jobs.example.com/  ', 'https://jobs.example.com/'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeUrl(input)).toBe(expected);
  });

  it('throws on an invalid URL', () => {
    expect(() => normalizeUrl('not a url')).toThrow(TypeError);
  });
});

describe('computeUrlIndex', () => {
  it('is the same for equivalent URLs, and differs between URLs and between users', async () => {
    const keys = await newKeys();
    const a = await computeUrlIndex(keys, 'https://jobs.example.com/123?utm_source=x');
    const b = await computeUrlIndex(keys, 'https://JOBS.example.com/123/#top');
    const other = await computeUrlIndex(keys, 'https://jobs.example.com/124');
    const otherUser = await computeUrlIndex(await newKeys(), 'https://jobs.example.com/123');

    expect(a).toHaveLength(32);
    expect(a).toEqual(b);
    expect(a).not.toEqual(other);
    expect(a).not.toEqual(otherUser);
  });
});
