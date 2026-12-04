// Percent-encoding of text in a URL, three ways (DEV-1, DEV-7), with readable decoding errors (DEV-9).
//
// - 'component': a query value or a path segment. Strict RFC 3986 (§2.2, §2.3): only the unreserved
//   characters A-Z a-z 0-9 - . _ ~ stay; encodeURIComponent also keeps ! ' ( ) *, encoded here.
// - 'uri': a whole URI, its delimiters (: / ? # [ ] @ ! $ & ' ( ) * + , ; =) kept, like encodeURI.
// - 'form': application/x-www-form-urlencoded (WHATWG URL §5), what an HTML form or URLSearchParams
//   sends: a space becomes "+", and a "+" in the input must be decoded as a space.
// Every mode encodes text as UTF-8 bytes (RFC 3986 §2.5).

export type UrlMode = 'component' | 'uri' | 'form';

export type DecodeError =
  | { kind: 'malformed'; index: number; sequence: string } // "%" not followed by two hex digits
  | { kind: 'not-utf8'; index: number; sequence: string }; // valid escapes, but not UTF-8 bytes (often Latin-1)

export type Decoded = { ok: true; value: string } | { ok: false; error: DecodeError };

const strictlyReserved = /[!'()*]/g;
const hex = (char: string) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`;

export function encodeUrl(text: string, mode: UrlMode): string {
  switch (mode) {
    case 'component':
      return encodeURIComponent(text).replace(strictlyReserved, hex);
    case 'uri':
      return encodeURI(text);
    case 'form':
      return new URLSearchParams([['', text]]).toString().slice(1);
  }
}

const utf8 = new TextDecoder('utf-8', { fatal: true });

/** The first problem of a percent-encoded string, or undefined when it decodes. */
export function findDecodeError(encoded: string): DecodeError | undefined {
  const malformed = /%(?![0-9A-Fa-f]{2})/.exec(encoded);
  // runs of consecutive escapes: their bytes must form UTF-8 characters
  for (const run of encoded.matchAll(/(?:%[0-9A-Fa-f]{2})+/g)) {
    if (malformed && malformed.index < run.index) break;
    const bytes = Uint8Array.from(run[0].slice(1).split('%'), (byte) => parseInt(byte, 16));
    try {
      utf8.decode(bytes);
    } catch {
      return { kind: 'not-utf8', index: run.index, sequence: run[0] };
    }
  }
  if (malformed) return { kind: 'malformed', index: malformed.index, sequence: encoded.slice(malformed.index, malformed.index + 3) };
  return undefined;
}

export function decodeUrl(encoded: string, mode: UrlMode): Decoded {
  const text = mode === 'form' ? encoded.replace(/\+/g, ' ') : encoded;
  const error = findDecodeError(text);
  if (error) return { ok: false, error };
  return { ok: true, value: mode === 'uri' ? decodeURI(text) : decodeURIComponent(text) };
}
