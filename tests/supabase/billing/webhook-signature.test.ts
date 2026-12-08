/**
 * @module tests/supabase/billing/webhook-signature
 * @description Unit tests for the Stripe webhook signature check (unit U6).
 * Payloads are signed here with Node's own HMAC, independently of the code
 * under test, which verifies through `crypto.subtle`.
 */

import { createHmac } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import {
  SIGNATURE_TOLERANCE_SECONDS,
  verifyStripeSignature,
} from '../../../supabase/functions/_shared/billing/webhook-signature.js';

const SECRET = 'whsec_test';
const NOW = new Date('2026-12-05T12:00:00.000Z');
const NOW_SECONDS = Math.floor(NOW.getTime() / 1000);
const PAYLOAD = JSON.stringify({ id: 'evt_test_1', type: 'invoice.payment_failed', data: { object: { customer: 'cus_test_1' } } });

function sign(payload: string, timestamp: number, secret = SECRET): string {
  return createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
}

function header(timestamp: number, ...signatures: string[]): string {
  return [`t=${timestamp}`, ...signatures.map((s) => `v1=${s}`)].join(',');
}

describe('verifyStripeSignature', () => {
  it('accepts a payload signed with the endpoint secret', async () => {
    const valid = header(NOW_SECONDS, sign(PAYLOAD, NOW_SECONDS));
    expect(await verifyStripeSignature(PAYLOAD, valid, SECRET, NOW)).toBe(true);
  });

  it('rejects a signature made with another secret', async () => {
    const wrong = header(NOW_SECONDS, sign(PAYLOAD, NOW_SECONDS, 'whsec_other'));
    expect(await verifyStripeSignature(PAYLOAD, wrong, SECRET, NOW)).toBe(false);
    expect(await verifyStripeSignature(PAYLOAD, header(NOW_SECONDS, sign(PAYLOAD, NOW_SECONDS)), '', NOW)).toBe(false);
  });

  it('rejects a body changed after signing', async () => {
    const signed = header(NOW_SECONDS, sign(PAYLOAD, NOW_SECONDS));
    expect(await verifyStripeSignature(PAYLOAD.replace('cus_test_1', 'cus_test_2'), signed, SECRET, NOW)).toBe(false);
  });

  it(`rejects a timestamp more than ${SIGNATURE_TOLERANCE_SECONDS} s away, accepting one just inside`, async () => {
    expect(SIGNATURE_TOLERANCE_SECONDS).toBe(300);
    const stale = NOW_SECONDS - 301;
    expect(await verifyStripeSignature(PAYLOAD, header(stale, sign(PAYLOAD, stale)), SECRET, NOW)).toBe(false);
    const future = NOW_SECONDS + 301;
    expect(await verifyStripeSignature(PAYLOAD, header(future, sign(PAYLOAD, future)), SECRET, NOW)).toBe(false);
    const recent = NOW_SECONDS - 299;
    expect(await verifyStripeSignature(PAYLOAD, header(recent, sign(PAYLOAD, recent)), SECRET, NOW)).toBe(true);
  });

  it('rejects a missing or malformed header', async () => {
    const good = sign(PAYLOAD, NOW_SECONDS);
    for (const bad of [null, '', 'garbage', `v1=${good}`, `t=${NOW_SECONDS}`, `t=soon,v1=${good}`, `t=${NOW_SECONDS},v0=${good}`]) {
      expect(await verifyStripeSignature(PAYLOAD, bad, SECRET, NOW)).toBe(false);
    }
  });

  it('accepts when any one of several v1 signatures matches (secret rotation)', async () => {
    const rotated = header(NOW_SECONDS, sign(PAYLOAD, NOW_SECONDS, 'whsec_old'), sign(PAYLOAD, NOW_SECONDS));
    expect(await verifyStripeSignature(PAYLOAD, rotated, SECRET, NOW)).toBe(true);
    const neither = header(NOW_SECONDS, sign(PAYLOAD, NOW_SECONDS, 'whsec_old'), 'deadbeef');
    expect(await verifyStripeSignature(PAYLOAD, neither, SECRET, NOW)).toBe(false);
  });
});
