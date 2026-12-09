/** Base64 encoding of bytes, as used by the API. */
export const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

/** Decodes base64 into bytes. */
export const fromB64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
