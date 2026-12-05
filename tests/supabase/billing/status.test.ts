/**
 * @module tests/supabase/billing/status
 * @description Unit tests for the active rule and the status messages (unit
 * U6, AC8.7.3, AC8.8.1). `isActive` is the rule U8's access check and U7's
 * alerts call.
 */

import { describe, it, expect } from 'vitest';
import { isActive, statusMessage, type SubscriptionState } from '../../../supabase/functions/_shared/billing/status.js';

const NOW = new Date('2026-12-05T12:00:00.000Z');
const LATER = new Date('2027-01-05T12:00:00.000Z');
const EARLIER = new Date('2026-11-05T12:00:00.000Z');

function state(overrides: Partial<SubscriptionState> = {}): SubscriptionState {
  return { status: 'active', currentPeriodEnd: LATER, cancelAtPeriodEnd: false, ...overrides };
}

describe('isActive', () => {
  it('is active before the period end', () => {
    expect(isActive(state(), NOW)).toBe(true);
    expect(isActive(state({ status: 'trialing' }), NOW)).toBe(true);
  });

  it('keeps a past_due subscription active within its period, then lapses it', () => {
    expect(isActive(state({ status: 'past_due' }), NOW)).toBe(true);
    expect(isActive(state({ status: 'past_due', currentPeriodEnd: EARLIER }), NOW)).toBe(false);
  });

  it('keeps a subscription cancelled at period end active until that date, then not (AC8.7.3)', () => {
    const cancelling = state({ cancelAtPeriodEnd: true });
    expect(isActive(cancelling, NOW)).toBe(true);
    expect(isActive(cancelling, LATER)).toBe(false);
    expect(isActive(cancelling, new Date(LATER.getTime() + 1))).toBe(false);
  });

  it('treats canceled, unpaid, incomplete and the other statuses as inactive', () => {
    for (const status of ['canceled', 'unpaid', 'incomplete', 'incomplete_expired', 'paused'] as const) {
      expect(isActive(state({ status }), NOW)).toBe(false);
    }
  });

  it('treats a missing period end or a missing subscription as inactive', () => {
    expect(isActive(state({ currentPeriodEnd: null }), NOW)).toBe(false);
    expect(isActive(null, NOW)).toBe(false);
  });
});

describe('statusMessage', () => {
  it('says the payment failed for past_due, unpaid and incomplete (AC8.8.1)', () => {
    expect(statusMessage(state({ status: 'past_due' }), NOW)).toBe('payment_failed');
    expect(statusMessage(state({ status: 'unpaid' }), NOW)).toBe('payment_failed');
    expect(statusMessage(state({ status: 'incomplete' }), NOW)).toBe('payment_failed');
  });

  it('says the subscription ended once it has lapsed or was cancelled (AC8.8.1)', () => {
    expect(statusMessage(state({ status: 'canceled' }), NOW)).toBe('subscription_ended');
    expect(statusMessage(state({ currentPeriodEnd: EARLIER }), NOW)).toBe('subscription_ended');
    expect(statusMessage(state({ status: 'past_due', currentPeriodEnd: EARLIER }), NOW)).toBe('subscription_ended');
  });

  it('says when a cancelling subscription ends, and nothing for a renewing one or none (AC8.7.3)', () => {
    expect(statusMessage(state({ cancelAtPeriodEnd: true }), NOW)).toBe('cancels_on');
    expect(statusMessage(state(), NOW)).toBeNull();
    expect(statusMessage(null, NOW)).toBeNull();
  });
});
