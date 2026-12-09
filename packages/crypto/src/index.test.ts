import { describe, expect, it } from 'vitest';
import {
  deriveAccountKeys,
  deriveMasterKey,
  generateDek,
  unwrapDek,
  wrapDek,
  type KdfParams,
} from './index';

// Deliberately weak Argon2 parameters to keep the tests fast.
const fastKdf: KdfParams = { alg: 'argon2id', m: 1024, t: 1, p: 1 };

const randomSalt = () => crypto.getRandomValues(new Uint8Array(16));

// Mirrors what the client does with a password: master key → authKey + KEK.
const keysFor = async (password: string, salt: Uint8Array, kdf = fastKdf) =>
  deriveAccountKeys(await deriveMasterKey(password, salt, kdf));

describe('deriveMasterKey', () => {
  it('produces a 32-byte key', async () => {
    const key = await deriveMasterKey('password', randomSalt(), fastKdf);
    expect(key).toBeInstanceOf(Uint8Array);
    expect(key).toHaveLength(32);
  });

  it('is deterministic for the same password, salt and parameters', async () => {
    const salt = randomSalt();
    const a = await deriveMasterKey('password', salt, fastKdf);
    const b = await deriveMasterKey('password', salt, fastKdf);
    expect(a).toEqual(b);
  });

  it('changes with the salt', async () => {
    const a = await deriveMasterKey('password', randomSalt(), fastKdf);
    const b = await deriveMasterKey('password', randomSalt(), fastKdf);
    expect(a).not.toEqual(b);
  });

  it('changes with the password', async () => {
    const salt = randomSalt();
    const a = await deriveMasterKey('password', salt, fastKdf);
    const b = await deriveMasterKey('passworD', salt, fastKdf);
    expect(a).not.toEqual(b);
  });

  it('changes with the KDF parameters', async () => {
    const salt = randomSalt();
    const a = await deriveMasterKey('password', salt, fastKdf);
    const b = await deriveMasterKey('password', salt, { ...fastKdf, t: 2 });
    expect(a).not.toEqual(b);
  });

  it('normalizes the password to NFKC (precomposed é = e + combining accent)', async () => {
    const salt = randomSalt();
    const composed = 'café';
    const decomposed = 'café';
    expect(composed).not.toBe(decomposed);
    expect(await deriveMasterKey(composed, salt, fastKdf)).toEqual(
      await deriveMasterKey(decomposed, salt, fastKdf),
    );
  });
});

describe('deriveAccountKeys', () => {
  it('derives a 32-byte authKey that differs from the master key', async () => {
    const master = await deriveMasterKey('password', randomSalt(), fastKdf);
    const { authKey } = await deriveAccountKeys(master);
    expect(authKey).toHaveLength(32);
    expect(authKey).not.toEqual(master);
  });

  it('is deterministic', async () => {
    const salt = randomSalt();
    const a = await keysFor('password', salt);
    const b = await keysFor('password', salt);
    expect(a.authKey).toEqual(b.authKey);

    // Two KEKs derived from the same master key are interchangeable.
    const dek = generateDek();
    const { wrapped, iv } = await wrapDek(dek, a.kek);
    expect(await unwrapDek(wrapped, b.kek, iv)).toEqual(dek);
  });

  it('produces a non-extractable AES-GCM 256 KEK', async () => {
    const { kek } = await keysFor('password', randomSalt());
    expect(kek.algorithm).toMatchObject({ name: 'AES-GCM', length: 256 });
    expect(kek.extractable).toBe(false);
    expect([...kek.usages].sort()).toEqual(['decrypt', 'encrypt']);
    await expect(crypto.subtle.exportKey('raw', kek)).rejects.toThrow();
  });
});

describe('generateDek', () => {
  it('generates 32 random bytes, different on each call', () => {
    const a = generateDek();
    const b = generateDek();
    expect(a).toHaveLength(32);
    expect(a).not.toEqual(b);
  });
});

describe('wrapDek / unwrapDek', () => {
  it('matches the sizes enforced by the SQL schema (48-byte wrapped key, 12-byte IV)', async () => {
    const { kek } = await keysFor('password', randomSalt());
    const { wrapped, iv } = await wrapDek(generateDek(), kek);
    expect(wrapped).toHaveLength(48);
    expect(iv).toHaveLength(12);
  });

  it('round-trips without loss', async () => {
    const { kek } = await keysFor('password', randomSalt());
    const dek = generateDek();
    const { wrapped, iv } = await wrapDek(dek, kek);
    expect(wrapped.subarray(0, 32)).not.toEqual(dek);
    expect(await unwrapDek(wrapped, kek, iv)).toEqual(dek);
  });

  it('uses a fresh IV on each wrap', async () => {
    const { kek } = await keysFor('password', randomSalt());
    const dek = generateDek();
    const a = await wrapDek(dek, kek);
    const b = await wrapDek(dek, kek);
    expect(a.iv).not.toEqual(b.iv);
    expect(a.wrapped).not.toEqual(b.wrapped);
  });

  it('fails with the KEK of a wrong password', async () => {
    const salt = randomSalt();
    const good = await keysFor('password', salt);
    const bad = await keysFor('wrong', salt);
    const { wrapped, iv } = await wrapDek(generateDek(), good.kek);
    await expect(unwrapDek(wrapped, bad.kek, iv)).rejects.toThrow();
  });

  it('fails if the ciphertext is tampered with', async () => {
    const { kek } = await keysFor('password', randomSalt());
    const { wrapped, iv } = await wrapDek(generateDek(), kek);
    wrapped[0]! ^= 0x01;
    await expect(unwrapDek(wrapped, kek, iv)).rejects.toThrow();
  });

  it('fails if the GCM tag is tampered with', async () => {
    const { kek } = await keysFor('password', randomSalt());
    const { wrapped, iv } = await wrapDek(generateDek(), kek);
    wrapped[47]! ^= 0x01;
    await expect(unwrapDek(wrapped, kek, iv)).rejects.toThrow();
  });

  it('fails with a wrong IV', async () => {
    const { kek } = await keysFor('password', randomSalt());
    const { wrapped } = await wrapDek(generateDek(), kek);
    await expect(unwrapDek(wrapped, kek, crypto.getRandomValues(new Uint8Array(12)))).rejects.toThrow();
  });
});

describe('end-to-end flows', () => {
  it('signup then login: same authKey, DEK recovered', async () => {
    // Signup: the client sends authKey + (wrapped, iv, salt, kdf) to the server.
    const salt = randomSalt();
    const signup = await keysFor('password', salt);
    const dek = generateDek();
    const stored = { salt, kdf: fastKdf, ...(await wrapDek(dek, signup.kek)) };

    // Login: the client re-derives everything from what the server returns.
    const login = await keysFor('password', stored.salt, stored.kdf);
    expect(login.authKey).toEqual(signup.authKey);
    expect(await unwrapDek(stored.wrapped, login.kek, stored.iv)).toEqual(dek);
  });

  it('password change: the DEK is re-wrapped and the old password no longer works', async () => {
    const oldSalt = randomSalt();
    const oldKeys = await keysFor('old-password', oldSalt);
    const dek = generateDek();
    const oldWrap = await wrapDek(dek, oldKeys.kek);

    // The client unlocks the DEK, then re-wraps it with the new KEK (new salt).
    const unlocked = await unwrapDek(oldWrap.wrapped, oldKeys.kek, oldWrap.iv);
    const newSalt = randomSalt();
    const newKeys = await keysFor('new-password', newSalt);
    const newWrap = await wrapDek(unlocked, newKeys.kek);

    expect(newKeys.authKey).not.toEqual(oldKeys.authKey);
    expect(await unwrapDek(newWrap.wrapped, newKeys.kek, newWrap.iv)).toEqual(dek);

    const oldKeysAgain = await keysFor('old-password', newSalt);
    await expect(unwrapDek(newWrap.wrapped, oldKeysAgain.kek, newWrap.iv)).rejects.toThrow();
  });

  it('works with the production Argon2 parameters', { timeout: 30_000 }, async () => {
    const prodKdf: KdfParams = { alg: 'argon2id', m: 65536, t: 3, p: 1 };
    const salt = randomSalt();
    const keys = await keysFor('password', salt, prodKdf);
    const dek = generateDek();
    const { wrapped, iv } = await wrapDek(dek, keys.kek);
    const again = await keysFor('password', salt, prodKdf);
    expect(await unwrapDek(wrapped, again.kek, iv)).toEqual(dek);
  });
});
