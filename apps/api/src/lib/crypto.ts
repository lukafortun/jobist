/**
 * Server-side cryptographic helpers: hashing of client secrets and opaque tokens.
 *
 * @module
 */
import { createHash, randomBytes } from "node:crypto";
import { argon2id, argon2Verify } from "hash-wasm";

// The secrets hashed here (auth keys) already carry 256 bits of entropy from the client:
// moderate Argon2 parameters (OWASP) are enough.
const ARGON2 = { memorySize: 19456, iterations: 2, parallelism: 1, hashLength: 32 };

/**
 * Hashes a secret with Argon2id and a random salt.
 *
 * @returns The hash in PHC format (`$argon2id$v=19$...`), which embeds the salt and parameters.
 */
export const hashSecret = (secret: Uint8Array): Promise<string> =>
  argon2id({ ...ARGON2, password: secret, salt: randomBytes(16), outputType: "encoded" });

// Dummy hash, checked when there is no real hash (unknown account),
// so the response takes as long as with a real account.
let dummyHash: Promise<string> | undefined;

/**
 * Checks a secret against a hash produced by {@link hashSecret}.
 *
 * When `hash` is `undefined` (unknown account), still runs a full verification against a dummy
 * hash so the timing does not reveal whether the account exists, then returns `false`.
 */
export const verifySecret = async (secret: Uint8Array, hash: string | undefined): Promise<boolean> => {
  dummyHash ??= hashSecret(randomBytes(32));
  const ok = await argon2Verify({ password: secret, hash: hash ?? (await dummyHash) });
  return ok && hash !== undefined;
};

/** Generates a random 32-byte opaque token (session, recovery…). Store only its {@link hashToken}. */
export const newToken = () => randomBytes(32);

/** SHA-256 of a token, as stored in the database. */
export const hashToken = (token: Uint8Array) => createHash("sha256").update(token).digest();
