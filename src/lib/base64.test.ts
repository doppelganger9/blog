import { describe, expect, it } from 'vitest';
import { decodeBase64, decodeBase64Bytes, encodeBase64, encodeBase64Url, isBase64Url, normalizeBase64, toBase64Url } from './base64.ts';

describe('encodeBase64 / decodeBase64', () => {
  it('follows the test vectors of RFC 4648 §10', () => {
    const vectors: [string, string][] = [['', ''], ['f', 'Zg=='], ['fo', 'Zm8='], ['foo', 'Zm9v'], ['foob', 'Zm9vYg=='], ['fooba', 'Zm9vYmE='], ['foobar', 'Zm9vYmFy']];
    for (const [text, base64] of vectors) {
      expect(encodeBase64(text)).toBe(base64);
      expect(decodeBase64(base64)).toBe(text);
    }
  });
  it('handles any UTF-8 text, where btoa throws (P-12)', () => {
    expect(encodeBase64('Café ☕')).toBe('Q2Fmw6kg4piV');
    expect(decodeBase64('Q2Fmw6kg4piV')).toBe('Café ☕');
    expect(() => btoa('Café ☕')).toThrow();
  });
  it('throws on bytes that are not UTF-8 text', () => {
    expect(() => decodeBase64('/w==')).toThrow();
    expect(decodeBase64Bytes('/w==')).toEqual(new Uint8Array([255]));
  });
});

describe('base64url (RFC 4648 §5)', () => {
  it('uses - and _ and drops the padding', () => {
    expect(encodeBase64Url('<<???>>')).toBe('PDw_Pz8-Pg');
    expect(toBase64Url('PDw/Pz8+Pg==')).toBe('PDw_Pz8-Pg');
  });
  it('is decoded like standard base64, padding or not', () => {
    expect(decodeBase64('PDw_Pz8-Pg')).toBe('<<???>>');
    expect(decodeBase64('PDw/Pz8+Pg==')).toBe('<<???>>');
  });
});

describe('normalizeBase64', () => {
  it('restores the padding and ignores MIME line breaks and spaces', () => {
    expect(normalizeBase64('Zm9v\r\nYg')).toBe('Zm9vYg==');
    expect(normalizeBase64('Zm9vYmE')).toBe('Zm9vYmE=');
    expect(normalizeBase64('Zm9v')).toBe('Zm9v');
  });
  it('rejects an impossible length', () => {
    expect(() => normalizeBase64('Zm9vY')).toThrow(/length/);
  });
});

describe('isBase64Url', () => {
  it('recognizes the base64url alphabet', () => {
    expect(isBase64Url('PDw_Pz8-Pg')).toBe(true);
    expect(isBase64Url('PDw/Pz8+Pg==')).toBe(false);
    expect(isBase64Url('Zm9v')).toBe(false);
    expect(isBase64Url('a-b=')).toBe(false);
  });
});
