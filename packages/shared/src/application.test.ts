import { randomBytes, randomUUID } from 'node:crypto';
import type { Static } from 'typebox';
import { Value } from 'typebox/value';
import { describe, expect, it } from 'vitest';
import {
  APPLICATION_STATUSES,
  ApplicationStatus,
  APPLICATION_CONTENT_MAX_BYTES,
  APPLICATION_CONTENT_VERSION,
  ApplicationContent,
  CreateApplicationRequest,
  UpdateApplicationRequest,
} from './application';

const b64 = (n: number) => randomBytes(n).toString('base64');

const content = {
  v: APPLICATION_CONTENT_VERSION,
  company: 'Acme',
  position: 'Backend developer',
  status: 'applied',
  url: 'https://jobs.example.com/123',
  location: 'Paris',
  salary: '50-55k€',
  appliedAt: '2026-12-09',
  statusHistory: [{ status: 'saved' }, { status: 'applied', date: '2026-12-09' }],
  description: 'Backend developer (Node.js)\n\nWe are looking for…',
  notes: '# Notes\nCall back next week.',
};

const envelope = { keyVersion: 1, ciphertext: b64(300), iv: b64(12), urlIndex: b64(32) };

describe('ApplicationContent', () => {
  it('accepts a full and a minimal application', () => {
    expect(Value.Check(ApplicationContent, content)).toBe(true);
    expect(Value.Check(ApplicationContent, { v: 1, company: 'Acme', position: 'Dev', status: 'saved' })).toBe(true);
  });

  it('allows unknown properties, for records written by newer clients', () => {
    expect(Value.Check(ApplicationContent, { ...content, v: 2, contacts: [] })).toBe(true);
  });

  it.each([
    ['an unknown status', { status: 'ghosted' }],
    ['an empty company', { company: '' }],
    ['a non-http URL', { url: 'javascript:alert(1)' }],
    ['an invalid date', { appliedAt: '2026-13-01' }],
    ['a date with a time', { appliedAt: '2026-12-09T10:00:00Z' }],
    ['an unknown status in the history', { statusHistory: [{ status: 'ghosted' }] }],
    ['a description over 30,000 characters', { description: 'a'.repeat(30_001) }],
  ])('rejects %s', (_, override) => {
    expect(Value.Check(ApplicationContent, { ...content, ...override })).toBe(false);
  });
});

describe('CreateApplicationRequest', () => {
  it('accepts an encrypted application, with or without urlIndex', () => {
    expect(Value.Check(CreateApplicationRequest, { id: randomUUID(), ...envelope })).toBe(true);
    expect(Value.Check(CreateApplicationRequest, { id: randomUUID(), ...envelope, urlIndex: null })).toBe(true);
  });

  it('bounds the ciphertext size', () => {
    // Base64 lengths only bound the size to within 3 bytes.
    const tooBig = b64(APPLICATION_CONTENT_MAX_BYTES + 16 + 3);
    expect(Value.Check(CreateApplicationRequest, { id: randomUUID(), ...envelope, ciphertext: tooBig })).toBe(false);
    expect(Value.Check(CreateApplicationRequest, { id: randomUUID(), ...envelope, ciphertext: '' })).toBe(false);
  });

  it('rejects a wrong IV size', () => {
    expect(Value.Check(CreateApplicationRequest, { id: randomUUID(), ...envelope, iv: b64(16) })).toBe(false);
  });
});

describe('UpdateApplicationRequest', () => {
  it('requires the revision being modified', () => {
    expect(Value.Check(UpdateApplicationRequest, { ...envelope, revision: 3 })).toBe(true);
    expect(Value.Check(UpdateApplicationRequest, envelope)).toBe(false);
  });
});

describe('ApplicationStatus', () => {
  it('matches APPLICATION_STATUSES exactly', () => {
    for (const status of APPLICATION_STATUSES) expect(Value.Check(ApplicationStatus, status)).toBe(true);
    expect(Value.Check(ApplicationStatus, 'ghosted')).toBe(false);
    // Compile-time check: the static type is the union of the statuses, not `never`.
    const status: Static<typeof ApplicationStatus> = APPLICATION_STATUSES[0];
    expect(status).toBe('saved');
  });
});
