/**
 * @module supabase/functions/_shared/billing/webhook-signature
 * @description Verifies the `Stripe-Signature` header of a webhook delivery
 * (unit U6) with Web Crypto only, so no Stripe SDK is needed. The header is
 * `t=<unix seconds>,v1=<hex HMAC-SHA256>[,v1=...]`; the signed text is
 * `<t>.<raw body>` keyed with the endpoint's signing secret. A delivery
 * passes when the timestamp is within {@link SIGNATURE_TOLERANCE_SECONDS}
 * of now and any `v1` value matches, compared in constant time (several
 * `v1` values appear while a secret is being rotated).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { timingSafeEqual } from '../ops/signals.ts';

/** Stripe's own default tolerance against replayed deliveries. */
export const SIGNATURE_TOLERANCE_SECONDS = 300;

interface ParsedHeader {
  timestamp: number;
  signatures: string[];
}

function parseHeader(header: string | null): ParsedHeader | null {
  if (!header) return null;
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const separator = part.indexOf('=');
    if (separator < 1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key === 't' && /^\d+$/.test(value)) timestamp = Number(value);
    if (key === 'v1' && value !== '') signatures.push(value);
  }
  return timestamp !== null && signatures.length > 0 ? { timestamp, signatures } : null;
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** True when `header` is a valid, fresh Stripe signature of `payload` (the raw request body). */
export async function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
  now: Date,
): Promise<boolean> {
  const parsed = parseHeader(header);
  if (!parsed || secret === '') return false;
  const age = Math.abs(Math.floor(now.getTime() / 1000) - parsed.timestamp);
  if (age > SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = await hmacSha256Hex(secret, `${parsed.timestamp}.${payload}`);
  let matched = false;
  for (const signature of parsed.signatures) matched = timingSafeEqual(signature, expected) || matched;
  return matched;
}
