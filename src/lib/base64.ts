// Base64 (RFC 4648 §4) and base64url (§5) of UTF-8 text. `btoa`/`atob` only handle Latin-1:
// the text goes through TextEncoder/TextDecoder first.

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

function bytesToBinary(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return binary;
}

/** Base64 of the UTF-8 bytes of `text` (standard alphabet, with padding). */
export function encodeBase64(text: string): string {
  return btoa(bytesToBinary(encoder.encode(text)));
}

/** base64url of the UTF-8 bytes of `text` (`-` and `_`, no padding, as in JWTs). */
export function encodeBase64Url(text: string): string {
  return toBase64Url(encodeBase64(text));
}

export function toBase64Url(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Standard base64 with padding, from base64 or base64url, ignoring white space (MIME line breaks). */
export function normalizeBase64(input: string): string {
  const base64 = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (base64.length % 4 === 1) throw new Error('Invalid base64: wrong length');
  return base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
}

/** The bytes of a base64 or base64url string. */
export function decodeBase64Bytes(input: string): Uint8Array {
  const binary = atob(normalizeBase64(input));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

/** The UTF-8 text of a base64 or base64url string; throws if the bytes are not UTF-8 text. */
export function decodeBase64(input: string): string {
  return decoder.decode(decodeBase64Bytes(input));
}

/** True when the string uses the base64url alphabet (`-` or `_`, no `+`, `/` or `=`). */
export function isBase64Url(input: string): boolean {
  return /[-_]/.test(input) && !/[+/=]/.test(input);
}
