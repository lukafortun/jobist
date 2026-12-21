/**
 * Client-side encryption of job applications.
 *
 * Two keys are derived from the DEK with HKDF, so that it is never used directly:
 * - **content key** (AES-256-GCM): encrypts the JSON content. The application `id` and `keyVersion` are bound to the
 *   ciphertext as additional authenticated data: a server that swaps the content of two applications, or replays it
 *   under another ID, makes decryption fail instead of showing the wrong data.
 * - **URL key** (HMAC-SHA-256): computes `urlIndex` from the normalized URL, so that duplicates can be found without
 *   the server learning the URL.
 *
 * @module
 */
import { APPLICATION_CONTENT_MAX_BYTES, ApplicationContent } from "@jobist/shared";
import { Value } from "typebox/value";

/** Keys derived from the DEK by {@link deriveApplicationKeys}. Both are non-extractable. */
export interface ApplicationKeys {
  content: CryptoKey;
  urlIndex: CryptoKey;
}

/** Encrypted content, ready to send to the API (once base64-encoded). */
export interface EncryptedContent {
  /** AES-GCM output: encrypted JSON followed by the 16-byte tag. */
  ciphertext: Uint8Array<ArrayBuffer>;
  /** Random 12-byte IV, new at every encryption. */
  iv: Uint8Array<ArrayBuffer>;
}

const hkdf = (info: string) => ({
  name: "HKDF",
  hash: "SHA-256",
  salt: new Uint8Array(32),
  info: new TextEncoder().encode(info),
});

/** Additional authenticated data of an application: ties the ciphertext to its ID and DEK version. */
const aad = (id: string, keyVersion: number) =>
  new TextEncoder().encode(`jt/v1/application:${id.toLowerCase()}:${String(keyVersion)}`);

/** Derives the application keys from the DEK (HKDF-SHA-256). */
export const deriveApplicationKeys = async (dek: Uint8Array<ArrayBuffer>): Promise<ApplicationKeys> => {
  const base = await crypto.subtle.importKey("raw", dek, "HKDF", false, ["deriveKey"]);
  const [content, urlIndex] = await Promise.all([
    crypto.subtle.deriveKey(hkdf("jt/v1/content"), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]),
    crypto.subtle.deriveKey(hkdf("jt/v1/url-index"), base, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"]),
  ]);
  return { content, urlIndex };
};

/** Why a content could not be saved, or null if it can: the checks of {@link encryptApplication}. */
export const contentProblem = (content: ApplicationContent): "invalid_content" | "content_too_large" | null => {
  if (!Value.Check(ApplicationContent, content)) return "invalid_content";
  const size = new TextEncoder().encode(JSON.stringify(content)).length;
  return size > APPLICATION_CONTENT_MAX_BYTES ? "content_too_large" : null;
};

/**
 * Validates and encrypts the content of an application.
 *
 * @throws Error `invalid_content` if the content does not match {@link ApplicationContent}.
 * @throws Error `content_too_large` if its JSON is larger than {@link APPLICATION_CONTENT_MAX_BYTES}.
 */
export const encryptApplication = async (
  keys: ApplicationKeys,
  id: string,
  keyVersion: number,
  content: ApplicationContent,
): Promise<EncryptedContent> => {
  const problem = contentProblem(content);
  if (problem) throw new Error(problem);
  const plaintext = new TextEncoder().encode(JSON.stringify(content));

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad(id, keyVersion) },
    keys.content,
    plaintext,
  );
  return { ciphertext: new Uint8Array(ciphertext), iv };
};

/**
 * Decrypts and validates the content of an application.
 *
 * @throws DOMException (`OperationError`) if the key, IV, ID or key version is wrong, or if the data was tampered with.
 * @throws Error `invalid_content` if the decrypted JSON does not match {@link ApplicationContent}.
 */
export const decryptApplication = async (
  keys: ApplicationKeys,
  id: string,
  keyVersion: number,
  { ciphertext, iv }: EncryptedContent,
): Promise<ApplicationContent> => {
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: aad(id, keyVersion) },
    keys.content,
    ciphertext,
  );
  const content: unknown = JSON.parse(new TextDecoder().decode(plaintext));
  if (!Value.Check(ApplicationContent, content)) throw new Error("invalid_content");
  return content;
};

/** Query parameters that only track where a click came from: they do not identify the posting. */
const TRACKING_PARAMS = /^(utm_.*|fbclid|gclid|msclkid|mc_cid|mc_eid|ref|refid|trk|trackingid)$/i;

/**
 * Normalizes a job posting URL, so that the same posting gives the same `urlIndex`: lowercase host (done by `URL`),
 * no fragment, no tracking parameters, remaining parameters sorted, no trailing slash.
 *
 * @throws TypeError if the URL is invalid.
 */
export const normalizeUrl = (url: string): string => {
  const parsed = new URL(url.trim());
  parsed.hash = "";
  for (const key of [...parsed.searchParams.keys()]) {
    if (TRACKING_PARAMS.test(key)) parsed.searchParams.delete(key);
  }
  parsed.searchParams.sort();
  if (parsed.pathname.length > 1) parsed.pathname = parsed.pathname.replace(/\/+$/, "");
  return parsed.toString();
};

/** HMAC-SHA-256 of the normalized URL: the `urlIndex` of an application (32 bytes). */
export const computeUrlIndex = async (keys: ApplicationKeys, url: string): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await crypto.subtle.sign("HMAC", keys.urlIndex, new TextEncoder().encode(normalizeUrl(url))));
