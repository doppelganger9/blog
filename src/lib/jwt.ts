// Decoding of JSON Web Tokens (RFC 7519), signed as JWS compact serialization (RFC 7515):
// three base64url parts separated by dots. Nothing leaves the browser; the signature is not verified.
import { decodeBase64, encodeBase64Url } from './base64.ts';

export type Json = Record<string, unknown>;

export interface DecodedJwt {
  header?: Json;
  payload?: Json;
  signature: string;
  /** what could not be decoded, or why the token is unusual */
  errors: string[];
  warnings: string[];
  /** 5 parts: an encrypted token (JWE, RFC 7516), whose payload cannot be read without the key */
  encrypted: boolean;
}

function decodePart(part: string, name: string, errors: string[]): Json | undefined {
  let text: string;
  try {
    text = decodeBase64(part);
  } catch {
    errors.push(`The ${name} is not valid base64url.`);
    return undefined;
  }
  try {
    const json = JSON.parse(text);
    if (json && typeof json === 'object' && !Array.isArray(json)) return json;
    errors.push(`The ${name} is not a JSON object.`);
  } catch {
    errors.push(`The ${name} is not valid JSON.`);
  }
  return undefined;
}

export function decodeJwt(input: string): DecodedJwt {
  const token = extractToken(input);
  const parts = token.split('.');
  const errors: string[] = [];
  const warnings: string[] = [];
  if (parts.length === 5) {
    return { header: decodePart(parts[0], 'header', errors), signature: '', errors, warnings, encrypted: true };
  }
  if (parts.length !== 3) {
    errors.push(`A signed JWT has 3 parts separated by dots; this one has ${parts.length}.`);
    return { signature: '', errors, warnings, encrypted: false };
  }
  const header = decodePart(parts[0], 'header', errors);
  const payload = decodePart(parts[1], 'payload', errors);
  if (header && String(header.alg).toLowerCase() === 'none') warnings.push('alg is "none": the token is not signed, anyone can forge it.');
  if (header && parts[2] === '' && String(header.alg).toLowerCase() !== 'none') warnings.push('The signature is empty.');
  if (payload && payload.exp === undefined) warnings.push('No exp claim: the token never expires.');
  return { header, payload, signature: parts[2], errors, warnings, encrypted: false };
}

/** A token rebuilt from edited header and payload, keeping the old signature (now invalid). */
export function encodeJwt(header: Json, payload: Json, signature: string): string {
  return `${encodeBase64Url(JSON.stringify(header))}.${encodeBase64Url(JSON.stringify(payload))}.${signature}`;
}

/**
 * The token found in pasted text: an `Authorization: Bearer` header, a cURL command, a cookie
 * or the token alone.
 */
export function extractToken(input: string): string {
  const trimmed = input.trim();
  const found = trimmed.match(/eyJ[\w-]*\.[\w-]*\.[\w-]*(?:\.[\w-]*\.[\w-]*)?/);
  return found ? found[0] : trimmed;
}

export interface TimeClaim {
  claim: 'exp' | 'nbf' | 'iat' | 'auth_time';
  label: string;
  date: Date;
  relative: string;
  /** exp in the past, or nbf in the future */
  problem?: string;
}

const TIME_CLAIMS: [TimeClaim['claim'], string][] = [
  ['iat', 'Issued at'],
  ['nbf', 'Not before'],
  ['exp', 'Expires'],
  ['auth_time', 'Authenticated at'],
];

/** "in 12 min", "3 h ago": the distance between `date` and `now`, rounded to its main unit. */
export function relativeTime(date: Date, now: Date): string {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  const [value, unit] =
    abs < 60 ? [abs, 's'] : abs < 3600 ? [Math.round(abs / 60), 'min'] : abs < 86400 ? [Math.round(abs / 3600), 'h'] : [Math.round(abs / 86400), 'd'];
  return seconds >= 0 ? `in ${value} ${unit}` : `${value} ${unit} ago`;
}

/** The NumericDate claims (seconds since 1970, RFC 7519 §2) of a payload, readable. */
export function timeClaims(payload: Json | undefined, now: Date, leewaySeconds = 0): TimeClaim[] {
  if (!payload) return [];
  const claims: TimeClaim[] = [];
  for (const [claim, label] of TIME_CLAIMS) {
    const value = payload[claim];
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    const date = new Date(value * 1000);
    const item: TimeClaim = { claim, label, date, relative: relativeTime(date, now) };
    if (claim === 'exp' && value + leewaySeconds <= now.getTime() / 1000) item.problem = 'expired';
    if (claim === 'nbf' && value - leewaySeconds > now.getTime() / 1000) item.problem = 'not valid yet';
    claims.push(item);
  }
  return claims;
}
