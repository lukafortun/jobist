/** Base64 encoding of bytes, as used by the API. Works by chunks: spreading a large array overflows the call stack. */
export const toB64 = (bytes: Uint8Array) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};

/** Decodes base64 into bytes. */
export const fromB64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
