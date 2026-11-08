import { describe, expect, it } from 'vitest';
import { encodeBase64Url } from './base64.ts';
import { decodeJwt, encodeJwt, extractToken, relativeTime, timeClaims } from './jwt.ts';

const jwtIo = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
const token = (header: object, payload: object, signature = 'sig') => `${encodeBase64Url(JSON.stringify(header))}.${encodeBase64Url(JSON.stringify(payload))}.${signature}`;

describe('decodeJwt', () => {
  it('decodes the header and the payload of a signed token', () => {
    const decoded = decodeJwt(jwtIo);
    expect(decoded.header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(decoded.payload).toEqual({ sub: '1234567890', name: 'John Doe', iat: 1516239022 });
    expect(decoded.signature).toBe('SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c');
    expect(decoded.errors).toEqual([]);
    expect(decoded.encrypted).toBe(false);
  });
  it('decodes base64url with - and _ and UTF-8 text (JWT-1, JWT-3)', () => {
    const decoded = decodeJwt(token({ alg: 'RS256' }, { name: 'Jérôme ~~~???', exp: 1893456000 }));
    expect(decoded.payload).toEqual({ name: 'Jérôme ~~~???', exp: 1893456000 });
    expect(decoded.errors).toEqual([]);
  });
  it('says which part is broken', () => {
    expect(decodeJwt('YQ.Yg.c').errors).toEqual(['The header is not valid JSON.', 'The payload is not valid JSON.']);
    expect(decodeJwt('###.e30.sig').errors).toEqual(['The header is not valid base64url.']);
    expect(decodeJwt(`${encodeBase64Url('[1]')}.e30.x`).errors).toEqual(['The header is not a JSON object.']);
    expect(decodeJwt(`${encodeBase64Url('null')}.e30.x`).errors).toEqual(['The header is not a JSON object.']);
    expect(decodeJwt(`${encodeBase64Url('"text"')}.e30.x`).errors).toEqual(['The header is not a JSON object.']);
    const wrongCount = decodeJwt('abc');
    expect(wrongCount.errors[0]).toMatch(/3 parts.*has 1/);
    expect(wrongCount).toMatchObject({ signature: '', encrypted: false });
  });
  it('recognizes an encrypted token (JWE, 5 parts)', () => {
    const jwe = `${encodeBase64Url('{"alg":"RSA-OAEP","enc":"A256GCM"}')}.key.iv.cipher.tag`;
    const decoded = decodeJwt(jwe);
    expect(decoded.encrypted).toBe(true);
    expect(decoded.header).toEqual({ alg: 'RSA-OAEP', enc: 'A256GCM' });
    expect(decoded.payload).toBeUndefined();
    expect(decoded.signature).toBe('');
    expect(decodeJwt('###.a.b.c.d').errors).toEqual(['The header is not valid base64url.']);
  });
  it('warns about unsigned tokens, empty signatures and tokens without expiry', () => {
    expect(decodeJwt(token({ alg: 'none' }, { exp: 1 }, '')).warnings).toEqual(['alg is "none": the token is not signed, anyone can forge it.']);
    expect(decodeJwt(token({ alg: 'HS256' }, { exp: 1 }, '')).warnings).toEqual(['The signature is empty.']);
    expect(decodeJwt(token({ alg: 'HS256' }, {})).warnings).toEqual(['No exp claim: the token never expires.']);
  });
});

describe('encodeJwt', () => {
  it('re-encodes in base64url without padding (JWT-2)', () => {
    const encoded = encodeJwt({ alg: 'HS256' }, { a: 'b>?' }, 'sig');
    expect(encoded).toBe('eyJhbGciOiJIUzI1NiJ9.eyJhIjoiYj4_In0.sig');
    expect(encoded).not.toMatch(/[+/=]/);
    expect(decodeJwt(encoded).payload).toEqual({ a: 'b>?' });
  });
});

describe('extractToken', () => {
  it('finds the token in a header, a cURL command or a cookie', () => {
    expect(extractToken(`Authorization: Bearer ${jwtIo}`)).toBe(jwtIo);
    expect(extractToken(`curl -H 'Authorization: Bearer ${jwtIo}' https://api.example.com`)).toBe(jwtIo);
    expect(extractToken(`session=${jwtIo}; Path=/; HttpOnly`)).toBe(jwtIo);
    expect(extractToken(`  ${jwtIo}\n`)).toBe(jwtIo);
  });
  it('keeps a five-part encrypted token whole', () => {
    expect(extractToken('Bearer eyJh.a.b.c.d')).toBe('eyJh.a.b.c.d');
  });
  it('returns the text as is when there is no token in it', () => {
    expect(extractToken(' not a token ')).toBe('not a token');
  });
});

describe('relativeTime', () => {
  const now = new Date('2026-11-08T12:00:00Z');
  it('rounds to the main unit, in the future or in the past', () => {
    expect(relativeTime(new Date('2026-11-08T12:00:30Z'), now)).toBe('in 30 s');
    expect(relativeTime(new Date('2026-11-08T12:12:00Z'), now)).toBe('in 12 min');
    expect(relativeTime(new Date('2026-11-08T09:00:00Z'), now)).toBe('3 h ago');
    expect(relativeTime(new Date('2026-11-01T12:00:00Z'), now)).toBe('7 d ago');
    expect(relativeTime(now, now)).toBe('in 0 s');
  });
  it('switches unit at a minute, an hour and a day', () => {
    expect(relativeTime(new Date(now.getTime() + 59_000), now)).toBe('in 59 s');
    expect(relativeTime(new Date(now.getTime() + 60_000), now)).toBe('in 1 min');
    expect(relativeTime(new Date(now.getTime() + 3600_000), now)).toBe('in 1 h');
    expect(relativeTime(new Date(now.getTime() + 86400_000), now)).toBe('in 1 d');
  });
});

describe('timeClaims (JWT-4)', () => {
  const now = new Date('2026-11-08T12:00:00Z');
  const t = (iso: string) => new Date(iso).getTime() / 1000;
  it('turns NumericDate claims into dates, in a fixed order', () => {
    const claims = timeClaims({ exp: t('2026-11-08T12:12:00Z'), iat: t('2026-11-08T11:00:00Z'), sub: 'x' }, now);
    expect(claims.map((c) => [c.claim, c.relative, c.problem])).toEqual([
      ['iat', '1 h ago', undefined],
      ['exp', 'in 12 min', undefined],
    ]);
    expect(claims[1].date.toISOString()).toBe('2026-11-08T12:12:00.000Z');
  });
  it('flags an expired token and a token not valid yet, within the leeway', () => {
    expect(timeClaims({ exp: t('2026-11-08T11:59:00Z') }, now)[0].problem).toBe('expired');
    expect(timeClaims({ exp: t('2026-11-08T12:00:00Z') }, now)[0].problem).toBe('expired');
    expect(timeClaims({ exp: t('2026-11-08T11:59:00Z') }, now, 120)[0].problem).toBeUndefined();
    expect(timeClaims({ nbf: t('2026-11-08T12:01:00Z') }, now)[0].problem).toBe('not valid yet');
    expect(timeClaims({ nbf: t('2026-11-08T12:01:00Z') }, now, 120)[0].problem).toBeUndefined();
    expect(timeClaims({ nbf: t('2026-11-08T12:00:00Z') }, now)[0].problem).toBeUndefined();
  });
  it('labels each claim, including auth_time (OpenID Connect)', () => {
    const claims = timeClaims({ exp: 1, nbf: 1, iat: 1, auth_time: 1 }, now);
    expect(claims.map((c) => [c.claim, c.label])).toEqual([
      ['iat', 'Issued at'], ['nbf', 'Not before'], ['exp', 'Expires'], ['auth_time', 'Authenticated at'],
    ]);
  });
  it('ignores missing or non-numeric claims', () => {
    expect(timeClaims({ exp: '2026', iat: NaN, nbf: Infinity, auth_time: null }, now)).toEqual([]);
    expect(timeClaims(undefined, now)).toEqual([]);
  });
});
