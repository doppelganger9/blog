import { describe, expect, it } from 'vitest';
import { decodeUrl, encodeUrl, findDecodeError } from './urlEncoding.ts';

describe('encodeUrl', () => {
  it('component: keeps only the unreserved characters of RFC 3986', () => {
    expect(encodeUrl("a-z_0.9~ !'()*", 'component')).toBe('a-z_0.9~%20%21%27%28%29%2A');
    expect(encodeUrl('a/b?c=d&e#f', 'component')).toBe('a%2Fb%3Fc%3Dd%26e%23f');
  });
  it('uri: keeps the delimiters of a whole URI (DEV-1: it used to decode instead)', () => {
    expect(encodeUrl('https://ex.com/a b?q=é&x=1#top', 'uri')).toBe('https://ex.com/a%20b?q=%C3%A9&x=1#top');
  });
  it('form: a space becomes "+", a "+" is encoded', () => {
    expect(encodeUrl('a b+c&d=é*', 'form')).toBe('a+b%2Bc%26d%3D%C3%A9*');
  });
  it('encodes text as UTF-8 bytes in every mode', () => {
    for (const mode of ['component', 'uri', 'form'] as const) expect(encodeUrl('☕', mode)).toBe('%E2%98%95');
  });
});

describe('decodeUrl', () => {
  it('reverses each mode', () => {
    const text = "Café ☕ a/b?c=d&e+f !'()*";
    for (const mode of ['component', 'uri', 'form'] as const) {
      expect(decodeUrl(encodeUrl(text, mode), mode)).toEqual({ ok: true, value: text });
    }
  });
  it('form: a "+" is a space, %2B a plus', () => {
    expect(decodeUrl('a+b%2Bc', 'form')).toEqual({ ok: true, value: 'a b+c' });
    expect(decodeUrl('a+b%2Bc', 'component')).toEqual({ ok: true, value: 'a+b+c' });
  });
  it('uri: keeps the escaped delimiters escaped', () => {
    expect(decodeUrl('a%2Fb%20c', 'uri')).toEqual({ ok: true, value: 'a%2Fb c' });
  });
  it('reports the position of a malformed escape (DEV-9)', () => {
    expect(decodeUrl('100%', 'component')).toEqual({ ok: false, error: { kind: 'malformed', index: 3, sequence: '%' } });
    expect(decodeUrl('a%2Gb', 'uri')).toEqual({ ok: false, error: { kind: 'malformed', index: 1, sequence: '%2G' } });
  });
  it('reports bytes that are not UTF-8, such as Latin-1', () => {
    expect(decodeUrl('caf%E9+cr%C3%A8me', 'form')).toEqual({ ok: false, error: { kind: 'not-utf8', index: 3, sequence: '%E9' } });
    expect(decodeUrl('ok%C3%A9%E2%98', 'component')).toEqual({ ok: false, error: { kind: 'not-utf8', index: 2, sequence: '%C3%A9%E2%98' } });
  });
});

describe('findDecodeError', () => {
  it('finds nothing in a valid string', () => {
    expect(findDecodeError('a%20b%E2%98%95')).toBeUndefined();
    expect(findDecodeError('plain')).toBeUndefined();
  });
  it('reports the first problem in the string', () => {
    expect(findDecodeError('%E9 then %')).toEqual({ kind: 'not-utf8', index: 0, sequence: '%E9' });
    expect(findDecodeError('% then %E9')).toEqual({ kind: 'malformed', index: 0, sequence: '% t' });
    expect(findDecodeError('%41% then')).toEqual({ kind: 'malformed', index: 3, sequence: '% t' });
  });
  it('accepts lower-case hexadecimal digits', () => {
    expect(findDecodeError('%c3%a9')).toBeUndefined();
  });
});
