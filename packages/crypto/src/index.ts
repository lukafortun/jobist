/**
 * Client-side cryptography of the zero-knowledge model.
 *
 * Key hierarchy:
 * 1. password + salt → **master key** (Argon2id, {@link deriveMasterKey});
 * 2. master key → **authKey**, sent to the server to log in, and **KEK**, which never leaves the client
 *    (HKDF, {@link deriveAccountKeys});
 * 3. the KEK encrypts the **DEK**, the random key that encrypts user data ({@link wrapDek} / {@link unwrapDek}).
 *
 * @packageDocumentation
 */
import { argon2id } from "hash-wasm";

/** Argon2id parameters: memory cost `m` (KiB), iterations `t`, parallelism `p`. */
export interface KdfParams { alg: "argon2id"; m: number; t: number; p: number }

/**
 * Derives the 32-byte master key from the password with Argon2id.
 *
 * The password is normalized to NFKC first, so the same password typed on different
 * devices (e.g. composed vs. decomposed accents) gives the same key.
 */
export const deriveMasterKey =async (password: string, salt: Uint8Array, kdf: KdfParams) => {
  const hash = await argon2id({
    password: password.normalize("NFKC"),
    salt,
    memorySize: kdf.m,
    iterations: kdf.t,
    parallelism: kdf.p,
    hashLength: 32,
    outputType: "binary",
  });
  return new Uint8Array(hash);
};

/**
 * Derives the account keys from the master key with HKDF-SHA-256.
 *
 * @returns `authKey`: 32 bytes sent to the server, which stores only a hash of it.
 *   `kek`: non-extractable AES-GCM 256 key that wraps the DEK; it never leaves the client.
 */
export const deriveAccountKeys =async (masterKey: Uint8Array<ArrayBuffer>) => {
  const base = await crypto.subtle.importKey("raw", masterKey, "HKDF", false, ["deriveBits", "deriveKey"]);
    const params = (info: string) => ({
    name: "HKDF", hash: "SHA-256",
    salt: new Uint8Array(32),
    info: new TextEncoder().encode(info),
    });

    const authKey = new Uint8Array(
    await crypto.subtle.deriveBits(params("jt/v1/auth"), base, 256),
    );

    const kek = await crypto.subtle.deriveKey(
    params("jt/v1/kek"), base,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
    );

    return {authKey, kek};
}




/** Generates a random 32-byte DEK (data encryption key). */
export const generateDek =() => {
    return crypto.getRandomValues(new Uint8Array(32));
}

/**
 * Encrypts the DEK with a KEK (AES-GCM, fresh random IV).
 *
 * @returns `wrapped`: 48 bytes (encrypted DEK + 16-byte GCM tag). `iv`: 12 bytes, to store alongside.
 */
export const wrapDek =async (dek: Uint8Array<ArrayBuffer>, kek: CryptoKey) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrapped = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    kek,
    dek,
  );
  return { wrapped: new Uint8Array(wrapped), iv };
};

/**
 * Decrypts a DEK wrapped by {@link wrapDek}.
 *
 * @throws DOMException (`OperationError`) if the KEK or IV is wrong, or if the data was tampered with.
 */
export const unwrapDek =async (wrapped: Uint8Array<ArrayBuffer>, kek: CryptoKey, iv : Uint8Array<ArrayBuffer>) => {
  const unwrapped = await crypto.subtle.decrypt(
    {name:"AES-GCM", iv},
    kek,
    wrapped
  );
  return new Uint8Array(unwrapped);
};export * from './application';
