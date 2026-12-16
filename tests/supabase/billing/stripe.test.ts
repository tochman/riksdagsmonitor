/**
 * @module tests/supabase/billing/stripe
 * @description Unit tests for the Stripe fetch adapter (unit U6) with a fake
 * `fetch` that records the URL, headers and body: the form encoding of
 * nested parameters, the secret-key header and pinned API version, the
 * Checkout session with Stripe Tax and address collection (AC8.2.1,
 * AC8.2.2), retrieving a session with its subscription, the Customer Portal
 * session, and failures as typed results (NFR8).
 */

import { describe, it, expect, vi } from 'vitest';
import {
  STRIPE_API_VERSION,
  createStripeFetchPort,
  createStripePortFromEnv,
  encodeForm,
  parseSubscription,
  type FetchLike,
} from '../../../supabase/functions/_shared/billing/stripe.js';

const PRICES = { monthly: 'price_monthly_test', yearly: 'price_yearly_test' } as const;
const SECRET = 'sk_test_fake';
const PERIOD_END_SECONDS = 1_799_366_400; // 2027-01-07T00:00:00Z

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: URLSearchParams;
}

/** A fake fetch answering every call with `status` and `json`, recording each call. */
function fakeFetch(status: number, json: unknown) {
  const calls: RecordedCall[] = [];
  const fetchFn = vi.fn<FetchLike>(async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: new URLSearchParams(init.body ?? '') });
    return { ok: status >= 200 && status < 300, status, json: async () => json };
  });
  return { fetchFn, calls };
}

function stripeSubscription(overrides: Record<string, unknown> = {}) {
  return {
    id: 'sub_test_1',
    object: 'subscription',
    customer: 'cus_test_1',
    status: 'active',
    cancel_at_period_end: false,
    current_period_end: PERIOD_END_SECONDS,
    items: { data: [{ price: { id: 'price_monthly_test', recurring: { interval: 'month' } } }] },
    ...overrides,
  };
}

describe('encodeForm', () => {
  it('encodes nested objects and arrays with bracket keys, skipping empty values', () => {
    const body = encodeForm({
      mode: 'subscription',
      line_items: [{ price: 'price_monthly_test', quantity: 1 }],
      automatic_tax: { enabled: true },
      customer_email: undefined,
      success_url: 'https://riksdagsmonitor.com/api/billing-return?session_id={CHECKOUT_SESSION_ID}',
    });
    const params = new URLSearchParams(body);
    expect(params.get('line_items[0][price]')).toBe('price_monthly_test');
    expect(params.get('line_items[0][quantity]')).toBe('1');
    expect(params.get('automatic_tax[enabled]')).toBe('true');
    expect(params.get('success_url')).toBe('https://riksdagsmonitor.com/api/billing-return?session_id={CHECKOUT_SESSION_ID}');
    expect(params.has('customer_email')).toBe(false);
  });
});

describe('createStripeFetchPort', () => {
  it('creates a subscription Checkout session with Stripe Tax, the address and the locked email', async () => {
    const fake = fakeFetch(200, { id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    const port = createStripeFetchPort({ secretKey: SECRET, prices: PRICES, fetchFn: fake.fetchFn });
    const result = await port.createCheckoutSession({
      planId: 'monthly',
      email: 'reader@example.org',
      accountId: 'user-1',
      successUrl: 'https://riksdagsmonitor.com/api/billing-return?session_id={CHECKOUT_SESSION_ID}',
      cancelUrl: 'https://riksdagsmonitor.com/subscribe/?checkout=cancelled',
    });
    expect(result).toEqual({ ok: true, value: { id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' } });
    const [call] = fake.calls;
    expect(call.url).toBe('https://api.stripe.com/v1/checkout/sessions');
    expect(call.method).toBe('POST');
    expect(call.headers).toMatchObject({
      Authorization: `Bearer ${SECRET}`,
      'Stripe-Version': STRIPE_API_VERSION,
      'Content-Type': 'application/x-www-form-urlencoded',
    });
    expect(Object.fromEntries(call.body)).toMatchObject({
      mode: 'subscription',
      'line_items[0][price]': 'price_monthly_test',
      'line_items[0][quantity]': '1',
      'automatic_tax[enabled]': 'true',
      billing_address_collection: 'required',
      customer_email: 'reader@example.org',
      client_reference_id: 'user-1',
      'metadata[plan_id]': 'monthly',
      cancel_url: 'https://riksdagsmonitor.com/subscribe/?checkout=cancelled',
    });
  });

  it('reuses a known customer, saving the collected address on it, and passes the account id', async () => {
    const fake = fakeFetch(200, { id: 'cs_test_2', url: 'https://checkout.stripe.com/c/pay/cs_test_2' });
    const port = createStripeFetchPort({ secretKey: SECRET, prices: PRICES, fetchFn: fake.fetchFn });
    await port.createCheckoutSession({
      planId: 'yearly',
      email: 'reader@example.org',
      customerId: 'cus_test_1',
      accountId: 'user-1',
      successUrl: 'https://riksdagsmonitor.com/api/billing-return?session_id={CHECKOUT_SESSION_ID}',
      cancelUrl: 'https://riksdagsmonitor.com/subscribe/?checkout=cancelled',
    });
    const body = Object.fromEntries(fake.calls[0].body);
    expect(body).toMatchObject({
      'line_items[0][price]': 'price_yearly_test',
      customer: 'cus_test_1',
      'customer_update[address]': 'auto',
      client_reference_id: 'user-1',
    });
    expect(body).not.toHaveProperty('customer_email');
  });

  it('retrieves a Checkout session with its subscription expanded', async () => {
    const fake = fakeFetch(200, {
      id: 'cs_test_1',
      status: 'complete',
      customer: 'cus_test_1',
      customer_details: { email: 'reader@example.org' },
      client_reference_id: null,
      metadata: { plan_id: 'monthly' },
      subscription: stripeSubscription(),
    });
    const port = createStripeFetchPort({ secretKey: SECRET, prices: PRICES, fetchFn: fake.fetchFn });
    const result = await port.retrieveCheckoutSession('cs_test_1');
    expect(fake.calls[0].url).toBe('https://api.stripe.com/v1/checkout/sessions/cs_test_1?expand%5B%5D=subscription');
    expect(fake.calls[0].method).toBe('GET');
    expect(result).toEqual({
      ok: true,
      value: {
        id: 'cs_test_1',
        status: 'complete',
        customerId: 'cus_test_1',
        email: 'reader@example.org',
        clientReferenceId: null,
        planId: 'monthly',
        subscription: {
          id: 'sub_test_1',
          customerId: 'cus_test_1',
          status: 'active',
          planId: 'monthly',
          currentPeriodEnd: new Date(PERIOD_END_SECONDS * 1000),
          cancelAtPeriodEnd: false,
        },
      },
    });
  });

  it('creates a Customer Portal session returning to the account page', async () => {
    const fake = fakeFetch(200, { id: 'bps_test_1', url: 'https://billing.stripe.com/p/session/test_1' });
    const port = createStripeFetchPort({ secretKey: SECRET, prices: PRICES, fetchFn: fake.fetchFn });
    const result = await port.createPortalSession({ customerId: 'cus_test_1', returnUrl: 'https://riksdagsmonitor.com/account/' });
    expect(result).toEqual({ ok: true, value: { url: 'https://billing.stripe.com/p/session/test_1' } });
    expect(fake.calls[0].url).toBe('https://api.stripe.com/v1/billing_portal/sessions');
    expect(Object.fromEntries(fake.calls[0].body)).toEqual({ customer: 'cus_test_1', return_url: 'https://riksdagsmonitor.com/account/' });
  });

  it('turns a non-2xx answer into a typed failure: 404 not_found, other 4xx invalid, 429 and 5xx unavailable', async () => {
    const answer = async (status: number) => {
      const fake = fakeFetch(status, { error: { type: 'invalid_request_error', code: 'resource_missing', message: 'No such checkout.session' } });
      return createStripeFetchPort({ secretKey: SECRET, prices: PRICES, fetchFn: fake.fetchFn }).retrieveCheckoutSession('cs_test_9');
    };
    expect(await answer(404)).toEqual({ ok: false, reason: 'not_found', status: 404, code: 'resource_missing' });
    expect(await answer(400)).toEqual({ ok: false, reason: 'invalid', status: 400, code: 'resource_missing' });
    expect(await answer(429)).toMatchObject({ ok: false, reason: 'unavailable', status: 429 });
    expect(await answer(502)).toMatchObject({ ok: false, reason: 'unavailable', status: 502 });
  });

  it('turns a network failure or an unreadable answer into "unavailable", and pings the monthly price', async () => {
    const failing = vi.fn<FetchLike>(async () => { throw new TypeError('fetch failed'); });
    const port = createStripeFetchPort({ secretKey: SECRET, prices: PRICES, fetchFn: failing });
    expect(await port.ping()).toEqual({ ok: false, reason: 'unavailable', status: 0 });
    expect(failing.mock.calls[0][0]).toBe('https://api.stripe.com/v1/prices/price_monthly_test');

    const garbled = fakeFetch(200, { id: 'cs_test_1' });
    const noUrl = await createStripeFetchPort({ secretKey: SECRET, prices: PRICES, fetchFn: garbled.fetchFn }).createCheckoutSession({
      planId: 'monthly', email: 'reader@example.org', accountId: 'user-1', successUrl: 'https://riksdagsmonitor.com/a', cancelUrl: 'https://riksdagsmonitor.com/b',
    });
    expect(noUrl).toMatchObject({ ok: false, reason: 'unavailable' });
  });
});

describe('createStripePortFromEnv', () => {
  const SECRETS: Record<string, string> = {
    STRIPE_SECRET_KEY: SECRET,
    STRIPE_PRICE_MONTHLY: PRICES.monthly,
    STRIPE_PRICE_YEARLY: PRICES.yearly,
  };

  it('uses the Stripe secrets when all three are set', async () => {
    const { fetchFn, calls } = fakeFetch(200, { id: PRICES.monthly });
    const port = createStripePortFromEnv((name) => SECRETS[name], fetchFn);
    expect(await port.ping()).toEqual({ ok: true, value: null });
    expect(calls[0]?.headers.Authorization).toBe(`Bearer ${SECRET}`);
  });

  it.each(Object.keys(SECRETS))('without %s: every call is unavailable and nothing is sent to Stripe', async (missing) => {
    const { fetchFn } = fakeFetch(200, { id: PRICES.monthly });
    const port = createStripePortFromEnv((name) => (name === missing ? ' ' : SECRETS[name]), fetchFn);
    expect(await port.ping()).toEqual({ ok: false, reason: 'unavailable', status: 0 });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('parseSubscription', () => {
  it('reads the plan from the price or its interval, the period end from the item, and the cancel flags', () => {
    const yearly = parseSubscription(stripeSubscription({
      items: { data: [{ price: { id: 'price_other', recurring: { interval: 'year' } }, current_period_end: PERIOD_END_SECONDS }] },
      current_period_end: undefined,
      cancel_at_period_end: true,
    }), PRICES);
    expect(yearly).toMatchObject({ planId: 'yearly', cancelAtPeriodEnd: true, currentPeriodEnd: new Date(PERIOD_END_SECONDS * 1000) });
    expect(parseSubscription(stripeSubscription({ customer: { id: 'cus_test_2' } }), PRICES)?.customerId).toBe('cus_test_2');
    expect(parseSubscription(stripeSubscription({ status: 'mystery' }), PRICES)).toBeNull();
    expect(parseSubscription('sub_test_1', PRICES)).toBeNull();
  });
});

// Unit U8 (AC8.10.4): deleting an account cancels its subscription at once.
describe('cancelSubscription', () => {
  it('cancels the subscription at once with DELETE /v1/subscriptions/:id', async () => {
    const fake = fakeFetch(200, stripeSubscription({ status: 'canceled' }));
    const port = createStripeFetchPort({ secretKey: SECRET, prices: PRICES, fetchFn: fake.fetchFn });
    expect(await port.cancelSubscription('sub_test_1')).toEqual({ ok: true, value: 'canceled' });
    expect(fake.calls[0].method).toBe('DELETE');
    expect(fake.calls[0].url).toBe('https://api.stripe.com/v1/subscriptions/sub_test_1');
    expect(fake.calls[0].headers.Authorization).toBe(`Bearer ${SECRET}`);
    expect(fake.calls[0].headers['Stripe-Version']).toBe(STRIPE_API_VERSION);
  });

  it('treats a subscription that is already cancelled or gone as cancelled, and an outage as unavailable', async () => {
    const answer = async (status: number) => {
      const fake = fakeFetch(status, { error: { type: 'invalid_request_error', code: 'resource_missing', message: 'No such subscription' } });
      return createStripeFetchPort({ secretKey: SECRET, prices: PRICES, fetchFn: fake.fetchFn }).cancelSubscription('sub_test_1');
    };
    expect(await answer(404)).toEqual({ ok: true, value: 'canceled' });
    expect(await answer(400)).toEqual({ ok: true, value: 'canceled' });
    expect(await answer(503)).toMatchObject({ ok: false, reason: 'unavailable', status: 503 });
  });
});
