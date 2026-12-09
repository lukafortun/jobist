/**
 * Code shared between the API, the web app, and the browser extension.
 *
 * @packageDocumentation
 */
export * from './schemas';
export * from './application';

/** Encodes bytes as a lowercase hexadecimal string. */
export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
