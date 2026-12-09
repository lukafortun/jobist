/**
 * Reusable validation schemas, for the API and the front end.
 *
 * On the front end, check a value with `Value.Check(Email, input)` from `typebox/value`.
 *
 * @module
 */
import { Type } from "typebox";

/**
 * Base64-encoded bytes: exactly `n` bytes, or between `n` and `max` bytes.
 *
 * @example
 * ```ts
 * const Iv = Bytes(12);
 * const Salt = Bytes(16, 64);
 * ```
 */
export const Bytes = (n: number, max = n) =>
  Type.String({ pattern: "^[A-Za-z0-9+/]*={0,2}$", minLength: 4 * Math.ceil(n / 3), maxLength: 4 * Math.ceil(max / 3) });

/** 256-bit key or token, in base64. */
export const Key = Bytes(32);

/** Email address (loose check: `something@something`, at most 254 characters). */
export const Email = Type.String({ maxLength: 254, pattern: "^[^\\s@]+@[^\\s@]+$" });

/** UUID in its canonical textual form. */
export const Uuid = Type.String({ pattern: "^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$" });
