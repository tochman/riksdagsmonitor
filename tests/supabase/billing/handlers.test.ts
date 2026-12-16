/**
 * @module tests/supabase/billing/handlers
 * @description Unit tests for the billing handlers (unit U6) with fake
 * ports and an injected clock: checkout, which needs a signed-in session
 * (AC8.1.2, AC8.2.1–AC8.2.3, AC8.8.1), the checkout return, which only
 * syncs the signed-in account's subscription (AC8.3.1, AC8.3.3), the Stripe
 * webhook (AC8.7.2, AC8.7.3), the status the pages read (AC8.7.1, AC8.9.2)
 * and the Customer Portal (AC8.7.2, AC8.7.3). The "account takeover" block
 * (Step 18a) proves that paying never signs anyone in or creates an account.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHmac } from 'node:crypto';
import { describe, it, expect, vi, type Mock } from 'vitest';
import {
  handleCheckout,
  handlePortal,
  handleReturn,
  handleStatus,
  handleWebhook,
  type BillingDeps,
  type WebhookRequest,
} from '../../../supabase/functions/_shared/billing/handlers.js';
import { parseSubscription, type StripeCheckoutSession, type StripePort } from '../../../supabase/functions/_shared/billing/stripe.js';
import type { SubscriptionRecord, SubscriptionStore } from '../../../supabase/functions/_shared/billing/store.js';
import type { AuthPort, AuthSession } from '../../../supabase/functions/_shared/accounts/ports.js';
import type { HttpResult, Logger } from '../../../supabase/functions/_shared/http.js';
import type { SignalStore } from '../../../supabase/functions/_shared/ops/signals.js';

const SITE_ORIGIN = 'https://riksdagsmonitor.com';
const NOW = new Date('2026-12-05T12:00:00.000Z');
const PERIOD_END = new Date('2027-01-05T12:00:00.000Z');
const EMAIL = 'reader@example.org';
const WEBHOOK_SECRET = 'whsec_test';
const PRICES = { monthly: 'price_monthly_test', yearly: 'price_yearly_test' } as const;
const STRIPE_UNAVAILABLE = { ok: false as const, reason: 'unavailable' as const, status: 503 };
const STORE_UNAVAILABLE = { ok: false as const, reason: 'unavailable' as const, detail: 'connection refused' };

const SESSION: AuthSession = { accessToken: 'access-token-1', refreshToken: 'refresh-token-1', user: { id: 'user-1', email: EMAIL } };

const ACTIVE: SubscriptionRecord = {
  accountId: 'user-1',
  planId: 'monthly',
  status: 'active',
  currentPeriodEnd: PERIOD_END,
  cancelAtPeriodEnd: false,
  stripeCustomerId: 'cus_test_1',
  stripeSubscriptionId: 'sub_test_1',
};

function completedCheckout(overrides: Partial<StripeCheckoutSession> = {}): StripeCheckoutSession {
  return {
    id: 'cs_test_1',
    status: 'complete',
    customerId: 'cus_test_1',
    email: EMAIL,
    clientReferenceId: 'user-1',
    planId: 'monthly',
    subscription: {
      id: 'sub_test_1',
      customerId: 'cus_test_1',
      status: 'active',
      planId: 'monthly',
      currentPeriodEnd: PERIOD_END,
      cancelAtPeriodEnd: false,
    },
    ...overrides,
  };
}

type Fake<T> = { [K in keyof T]: T[K] extends (...args: infer A) => infer R ? Mock<(...args: A) => R> : T[K] };

function makeDeps() {
  const stripe: Fake<StripePort> = {
    createCheckoutSession: vi.fn<StripePort['createCheckoutSession']>(async () => ({
      ok: true,
      value: { id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' },
    })),
    retrieveCheckoutSession: vi.fn<StripePort['retrieveCheckoutSession']>(async () => ({ ok: true, value: completedCheckout() })),
    createPortalSession: vi.fn<StripePort['createPortalSession']>(async () => ({
      ok: true,
      value: { url: 'https://billing.stripe.com/p/session/test_1' },
    })),
    ping: vi.fn<StripePort['ping']>(async () => ({ ok: true, value: null })),
    readSubscription: vi.fn<StripePort['readSubscription']>((raw) => parseSubscription(raw, PRICES)),
    cancelSubscription: vi.fn<StripePort['cancelSubscription']>(async () => ({ ok: true, value: 'canceled' })),
  };
  const store: Fake<SubscriptionStore> = {
    findByAccount: vi.fn<SubscriptionStore['findByAccount']>(async () => ({ ok: true, value: null })),
    findByCustomer: vi.fn<SubscriptionStore['findByCustomer']>(async () => ({ ok: true, value: ACTIVE })),
    upsert: vi.fn<SubscriptionStore['upsert']>(async () => ({ ok: true, value: null })),
    recordEvent: vi.fn<SubscriptionStore['recordEvent']>(async () => ({ ok: true, value: 'recorded' })),
    forgetEvent: vi.fn<SubscriptionStore['forgetEvent']>(async () => ({ ok: true, value: null })),
    ping: vi.fn<SubscriptionStore['ping']>(async () => ({ ok: true, value: null })),
  };
  const auth: Fake<AuthPort> = {
    sendSignInLink: vi.fn<AuthPort['sendSignInLink']>(async () => ({ ok: true, value: null })),
    verifySignInLink: vi.fn<AuthPort['verifySignInLink']>(async () => ({ ok: true, value: { session: SESSION, isNewAccount: false } })),
    refreshSession: vi.fn<AuthPort['refreshSession']>(async () => ({ ok: true, value: SESSION })),
    getUser: vi.fn<AuthPort['getUser']>(async () => ({ ok: true, value: SESSION.user })),
    signOut: vi.fn<AuthPort['signOut']>(async () => ({ ok: true, value: null })),
  };
  const signals = {
    insert: vi.fn<SignalStore['insert']>(async () => undefined),
    listSince: vi.fn<SignalStore['listSince']>(async () => []),
  };
  const logger = { error: vi.fn<Logger['error']>(), info: vi.fn<Logger['info']>() };
  const deps: BillingDeps = {
    stripe,
    store,
    auth,
    signals,
    logger,
    now: () => NOW,
    config: { siteOrigin: SITE_ORIGIN, webhookSecret: WEBHOOK_SECRET },
  };
  return { deps, stripe, store, auth, signals, logger };
}

/** A structural request (happy-dom's Web Request drops Origin and Cookie). */
function makeRequest(options: { method?: string; path: string; headers?: Record<string, string>; body?: string }): WebhookRequest {
  const headers = new Map(Object.entries(options.headers ?? {}).map(([key, value]) => [key.toLowerCase(), value]));
  return {
    method: options.method ?? 'GET',
    url: `${SITE_ORIGIN}${options.path}`,
    headers: { get: (name: string) => headers.get(name.toLowerCase()) ?? null },
    json: async () => JSON.parse(options.body ?? ''),
    text: async () => options.body ?? '',
  };
}

const SIGNED_IN = { Cookie: 'rm_access=access-token-1; rm_refresh=refresh-token-1' };

function checkoutRequest(body: unknown, headers: Record<string, string> = {}): WebhookRequest {
  return makeRequest({ method: 'POST', path: '/api/billing-checkout', headers: { Origin: SITE_ORIGIN, ...headers }, body: JSON.stringify(body) });
}

function header(result: HttpResult, name: string): string | undefined {
  return result.headers.find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1];
}

function setCookies(result: HttpResult): string[] {
  return result.headers.filter(([key]) => key.toLowerCase() === 'set-cookie').map(([, value]) => value);
}

function body(result: HttpResult): unknown {
  return result.body === null ? null : JSON.parse(result.body);
}

function signalsOf(signals: { insert: Mock<SignalStore['insert']> }): Array<[string, string]> {
  return signals.insert.mock.calls.map(([event]) => [event.kind, event.outcome]);
}

/* -------------------------------------------------------------------------- */
/*  Checkout                                                                  */
/* -------------------------------------------------------------------------- */

describe('handleCheckout', () => {
  it('signed in: returns the Stripe address for the session\'s own account (AC8.1.2, AC8.2.1)', async () => {
    const { deps, stripe, signals } = makeDeps();
    const result = await handleCheckout(checkoutRequest({ plan: 'yearly' }, SIGNED_IN), deps);
    expect(result.status).toBe(200);
    expect(body(result)).toEqual({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    expect(stripe.createCheckoutSession).toHaveBeenCalledWith({
      planId: 'yearly',
      email: EMAIL,
      accountId: 'user-1',
      successUrl: `${SITE_ORIGIN}/api/billing-return?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${SITE_ORIGIN}/subscribe/?checkout=cancelled`,
    });
    expect(signalsOf(signals)).toEqual([['checkout', 'success']]);
  });

  it('signed in: reuses the account\'s own Stripe customer', async () => {
    const { deps, stripe, store } = makeDeps();
    store.findByAccount.mockResolvedValueOnce({ ok: true, value: { ...ACTIVE, status: 'canceled' } });
    expect((await handleCheckout(checkoutRequest({ plan: 'monthly' }, SIGNED_IN), deps)).status).toBe(200);
    expect(store.findByAccount).toHaveBeenCalledWith('user-1');
    expect(stripe.createCheckoutSession).toHaveBeenCalledWith(expect.objectContaining({ accountId: 'user-1', customerId: 'cus_test_1' }));
  });

  it('rejects an unknown plan or a malformed body with 400 invalid_plan', async () => {
    const { deps, stripe } = makeDeps();
    expect(body(await handleCheckout(checkoutRequest({ plan: 'weekly' }, SIGNED_IN), deps))).toEqual({ error: 'invalid_plan' });
    const malformed = makeRequest({ method: 'POST', path: '/api/billing-checkout', headers: { Origin: SITE_ORIGIN, ...SIGNED_IN }, body: '{' });
    expect((await handleCheckout(malformed, deps)).status).toBe(400);
    expect(stripe.createCheckoutSession).not.toHaveBeenCalled();
  });

  it('rejects a foreign Origin with 403 and other methods with 405', async () => {
    const { deps, stripe } = makeDeps();
    const foreign = await handleCheckout(checkoutRequest({ plan: 'monthly' }, { ...SIGNED_IN, Origin: 'https://evil.example' }), deps);
    expect(foreign.status).toBe(403);
    expect(body(foreign)).toEqual({ error: 'forbidden_origin' });
    expect((await handleCheckout(makeRequest({ path: '/api/billing-checkout' }), deps)).status).toBe(405);
    expect(stripe.createCheckoutSession).not.toHaveBeenCalled();
  });

  it('answers 409 already_subscribed when the signed-in account is already active (AC8.8.1)', async () => {
    const { deps, stripe, store, signals } = makeDeps();
    store.findByAccount.mockResolvedValueOnce({ ok: true, value: ACTIVE });
    const result = await handleCheckout(checkoutRequest({ plan: 'monthly' }, SIGNED_IN), deps);
    expect(result.status).toBe(409);
    expect(body(result)).toEqual({ error: 'already_subscribed' });
    expect(stripe.createCheckoutSession).not.toHaveBeenCalled();
    expect(signalsOf(signals)).toEqual([['checkout', 'failure']]);
  });

  it('answers 503 signup_unavailable when Stripe or the database is down (AC8.9.2)', async () => {
    const stripeDown = makeDeps();
    stripeDown.stripe.createCheckoutSession.mockResolvedValueOnce(STRIPE_UNAVAILABLE);
    const result = await handleCheckout(checkoutRequest({ plan: 'monthly' }, SIGNED_IN), stripeDown.deps);
    expect(result.status).toBe(503);
    expect(body(result)).toEqual({ error: 'signup_unavailable' });
    expect(signalsOf(stripeDown.signals)).toEqual([['checkout', 'error']]);
    expect(stripeDown.logger.error).toHaveBeenCalled();

    const dbDown = makeDeps();
    dbDown.store.findByAccount.mockResolvedValueOnce(STORE_UNAVAILABLE);
    expect(body(await handleCheckout(checkoutRequest({ plan: 'monthly' }, SIGNED_IN), dbDown.deps))).toEqual({ error: 'signup_unavailable' });

    const authDown = makeDeps();
    authDown.auth.getUser.mockResolvedValueOnce({ ok: false, reason: 'unavailable' });
    expect((await handleCheckout(checkoutRequest({ plan: 'monthly' }, SIGNED_IN), authDown.deps)).status).toBe(503);
  });

  it('refreshes an expired access token and passes the renewed cookies on', async () => {
    const { deps, auth } = makeDeps();
    auth.getUser.mockResolvedValueOnce({ ok: false, reason: 'expired' });
    const result = await handleCheckout(checkoutRequest({ plan: 'monthly' }, SIGNED_IN), deps);
    expect(result.status).toBe(200);
    expect(auth.refreshSession).toHaveBeenCalledWith('refresh-token-1');
    expect(setCookies(result).some((cookie) => cookie.startsWith('rm_access=access-token-1'))).toBe(true);
  });
});

/* -------------------------------------------------------------------------- */
/*  Return                                                                    */
/* -------------------------------------------------------------------------- */

function returnRequest(query = '?session_id=cs_test_1', headers: Record<string, string> = SIGNED_IN): WebhookRequest {
  return makeRequest({ path: `/api/billing-return${query}`, headers });
}

describe('handleReturn', () => {
  it('signed in, complete and active: saves the subscription on the session\'s account and opens the members\' area (AC8.3.1)', async () => {
    const { deps, store, signals } = makeDeps();
    const result = await handleReturn(returnRequest(), deps);
    expect(result.status).toBe(303);
    expect(header(result, 'Location')).toBe(`${SITE_ORIGIN}/members/`);
    expect(header(result, 'Referrer-Policy')).toBe('no-referrer');
    expect(store.upsert).toHaveBeenCalledWith(ACTIVE, NOW);
    expect(store.recordEvent).toHaveBeenCalledWith('return:cs_test_1', 'checkout.return');
    expect(setCookies(result)).toEqual([]);
    expect(signalsOf(signals)).toEqual([['payment', 'success']]);
  });

  it('complete but not yet active: shows "being confirmed" (AC8.3.3)', async () => {
    const { deps, stripe } = makeDeps();
    stripe.retrieveCheckoutSession.mockResolvedValueOnce({
      ok: true,
      value: completedCheckout({ subscription: { ...completedCheckout().subscription!, status: 'incomplete' } }),
    });
    const result = await handleReturn(returnRequest(), deps);
    expect(header(result, 'Location')).toBe(`${SITE_ORIGIN}/subscribe/?checkout=confirming`);
    expect(setCookies(result)).toEqual([]);
  });

  it('signed out, or with an expired access token: asks the person to sign in to finish, and touches nothing', async () => {
    const signedOut = makeDeps();
    const result = await handleReturn(returnRequest('?session_id=cs_test_1', {}), signedOut.deps);
    expect(header(result, 'Location')).toBe(`${SITE_ORIGIN}/subscribe/?checkout=signin`);
    expect(signedOut.stripe.retrieveCheckoutSession).not.toHaveBeenCalled();
    expect(signedOut.store.upsert).not.toHaveBeenCalled();

    // The return never refreshes: a rotated refresh token would need new cookies.
    const expired = makeDeps();
    expired.auth.getUser.mockResolvedValueOnce({ ok: false, reason: 'expired' });
    const late = await handleReturn(returnRequest(), expired.deps);
    expect(header(late, 'Location')).toBe(`${SITE_ORIGIN}/subscribe/?checkout=signin`);
    expect(expired.auth.refreshSession).not.toHaveBeenCalled();
    expect(setCookies(late)).toEqual([]);
  });

  it('sends an unknown or still open session to ?checkout=failed', async () => {
    const unknown = makeDeps();
    unknown.stripe.retrieveCheckoutSession.mockResolvedValueOnce({ ok: false, reason: 'not_found', status: 404 });
    const missing = await handleReturn(returnRequest('?session_id=cs_test_9'), unknown.deps);
    expect(header(missing, 'Location')).toBe(`${SITE_ORIGIN}/subscribe/?checkout=failed`);
    expect(signalsOf(unknown.signals)).toEqual([['payment', 'failure']]);

    const open = makeDeps();
    open.stripe.retrieveCheckoutSession.mockResolvedValueOnce({ ok: true, value: completedCheckout({ status: 'open' }) });
    expect(header(await handleReturn(returnRequest(), open.deps), 'Location')).toBe(`${SITE_ORIGIN}/subscribe/?checkout=failed`);
    expect(open.store.upsert).not.toHaveBeenCalled();
  });

  it('sends the person to ?checkout=unavailable when Stripe, the database or sign-in is down', async () => {
    const stripeDown = makeDeps();
    stripeDown.stripe.retrieveCheckoutSession.mockResolvedValueOnce(STRIPE_UNAVAILABLE);
    expect(header(await handleReturn(returnRequest(), stripeDown.deps), 'Location')).toBe(`${SITE_ORIGIN}/subscribe/?checkout=unavailable`);
    expect(signalsOf(stripeDown.signals)).toEqual([['payment', 'error']]);

    const dbDown = makeDeps();
    dbDown.store.upsert.mockResolvedValueOnce(STORE_UNAVAILABLE);
    expect(header(await handleReturn(returnRequest(), dbDown.deps), 'Location')).toBe(`${SITE_ORIGIN}/subscribe/?checkout=unavailable`);

    const authDown = makeDeps();
    authDown.auth.getUser.mockResolvedValueOnce({ ok: false, reason: 'unavailable' });
    expect(header(await handleReturn(returnRequest(), authDown.deps), 'Location')).toBe(`${SITE_ORIGIN}/subscribe/?checkout=unavailable`);
  });

  it('answers 400 when session_id is missing, and 405 for other methods', async () => {
    const { deps, stripe } = makeDeps();
    const result = await handleReturn(returnRequest(''), deps);
    expect(result.status).toBe(400);
    expect(body(result)).toEqual({ error: 'missing_session' });
    expect((await handleReturn(makeRequest({ method: 'POST', path: '/api/billing-return?session_id=cs_test_1' }), deps)).status).toBe(405);
    expect(stripe.retrieveCheckoutSession).not.toHaveBeenCalled();
  });

  it('a replayed return address redirects again but counts the payment once', async () => {
    const { deps, store, signals } = makeDeps();
    store.recordEvent.mockResolvedValueOnce({ ok: true, value: 'duplicate' });
    const result = await handleReturn(returnRequest(), deps);
    expect(header(result, 'Location')).toBe(`${SITE_ORIGIN}/members/`);
    expect(signalsOf(signals)).toEqual([]);
  });

  it('a failed return names ?checkout=failed and never removes the replay record', async () => {
    const { deps, stripe, store } = makeDeps();
    stripe.retrieveCheckoutSession.mockResolvedValueOnce({ ok: true, value: completedCheckout({ customerId: null, subscription: null }) });
    const result = await handleReturn(returnRequest(), deps);
    expect(header(result, 'Location')).toBe(`${SITE_ORIGIN}/subscribe/?checkout=failed`);
    expect(store.forgetEvent).not.toHaveBeenCalled();
  });
});

/* -------------------------------------------------------------------------- */
/*  Account takeover (Step 18a): paying never signs in or creates an account  */
/* -------------------------------------------------------------------------- */

describe('account takeover is closed', () => {
  it('an anonymous checkout gets 401 session_expired and never a Checkout address, whatever email is posted', async () => {
    const { deps, stripe, store, signals } = makeDeps();
    const result = await handleCheckout(checkoutRequest({ plan: 'monthly', email: 'victim@example.org' }), deps);
    expect(result.status).toBe(401);
    expect(body(result)).toEqual({ error: 'session_expired' });
    expect(stripe.createCheckoutSession).not.toHaveBeenCalled();
    expect(store.findByAccount).not.toHaveBeenCalled();
    expect(signalsOf(signals)).toEqual([]);
  });

  it('a posted email is ignored: Checkout gets only the session\'s email and account id', async () => {
    const { deps, stripe } = makeDeps();
    await handleCheckout(checkoutRequest({ plan: 'monthly', email: 'victim@example.org', accountId: 'user-9' }, SIGNED_IN), deps);
    const request = stripe.createCheckoutSession.mock.calls[0]![0];
    expect(request.email).toBe(EMAIL);
    expect(request.accountId).toBe('user-1');
    expect(JSON.stringify(request)).not.toContain('victim');
  });

  it('409 cannot be used to probe an email: anonymous requests are refused before any lookup', async () => {
    const { deps, store } = makeDeps();
    store.findByAccount.mockResolvedValue({ ok: true, value: ACTIVE });
    const probe = await handleCheckout(checkoutRequest({ plan: 'monthly', email: EMAIL }), deps);
    expect(probe.status).toBe(401);
    expect(store.findByAccount).not.toHaveBeenCalled();
  });

  it('the return never sets session cookies or signs anyone in, for any outcome', async () => {
    const outcomes: Array<(d: ReturnType<typeof makeDeps>) => void> = [
      () => undefined,
      (d) => d.stripe.retrieveCheckoutSession.mockResolvedValueOnce({ ok: true, value: completedCheckout({ clientReferenceId: 'user-9' }) }),
      (d) => d.store.recordEvent.mockResolvedValueOnce({ ok: true, value: 'duplicate' }),
    ];
    for (const setUp of outcomes) {
      for (const headers of [SIGNED_IN, {}]) {
        const d = makeDeps();
        setUp(d);
        const result = await handleReturn(returnRequest('?session_id=cs_test_1', headers), d.deps);
        expect(setCookies(result)).toEqual([]);
        expect(d.auth.verifySignInLink).not.toHaveBeenCalled();
        expect(d.auth.sendSignInLink).not.toHaveBeenCalled();
      }
    }
  });

  it('a Checkout session paid for another account is refused on return and saved nowhere', async () => {
    for (const clientReferenceId of ['user-9', null]) {
      const { deps, stripe, store, logger, signals } = makeDeps();
      stripe.retrieveCheckoutSession.mockResolvedValueOnce({ ok: true, value: completedCheckout({ clientReferenceId }) });
      const result = await handleReturn(returnRequest(), deps);
      expect(header(result, 'Location')).toBe(`${SITE_ORIGIN}/subscribe/?checkout=failed`);
      expect(store.upsert).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalledWith('billing_return_account_mismatch', expect.anything());
      expect(signalsOf(signals)).toEqual([['payment', 'failure']]);
    }
  });

  it('the webhook links a checkout only to the account it was started by, and never creates one', async () => {
    const { deps, stripe, store } = makeDeps();
    stripe.retrieveCheckoutSession.mockResolvedValueOnce({ ok: true, value: completedCheckout({ clientReferenceId: null }) });
    const event = { id: 'evt_test_5', type: 'checkout.session.completed', data: { object: { id: 'cs_test_1', mode: 'subscription' } } };
    expect((await handleWebhook(signedWebhook(event), deps)).status).toBe(200);
    expect(store.upsert).not.toHaveBeenCalled();
  });

  it('no billing code can create users, confirm emails or mint sign-in links', () => {
    const dir = resolve(process.cwd(), 'supabase/functions/_shared/billing');
    for (const file of readdirSync(dir)) {
      const source = readFileSync(resolve(dir, file), 'utf8');
      expect(source, file).not.toMatch(/createUser|email_confirm|generateLink|verifySignInLink|account_id_by_email/);
    }
    const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261205000001_billing.sql'), 'utf8');
    expect(migration).not.toContain('account_id_by_email');
  });
});

/* -------------------------------------------------------------------------- */
/*  Webhook                                                                   */
/* -------------------------------------------------------------------------- */

function signedWebhook(event: unknown, secret = WEBHOOK_SECRET): WebhookRequest {
  const payload = JSON.stringify(event);
  const timestamp = Math.floor(NOW.getTime() / 1000);
  const signature = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
  return makeRequest({ method: 'POST', path: '/api/stripe-webhook', headers: { 'Stripe-Signature': `t=${timestamp},v1=${signature}` }, body: payload });
}

function subscriptionEvent(type: string, overrides: Record<string, unknown> = {}) {
  return {
    id: 'evt_test_1',
    type,
    data: {
      object: {
        id: 'sub_test_1',
        object: 'subscription',
        customer: 'cus_test_1',
        status: 'active',
        cancel_at_period_end: false,
        current_period_end: Math.floor(PERIOD_END.getTime() / 1000),
        items: { data: [{ price: { id: 'price_yearly_test', recurring: { interval: 'year' } } }] },
        ...overrides,
      },
    },
  };
}

describe('handleWebhook', () => {
  it('rejects a bad, stale or missing signature with 400 and writes nothing', async () => {
    const { deps, store } = makeDeps();
    const forged = await handleWebhook(signedWebhook(subscriptionEvent('customer.subscription.updated'), 'whsec_other'), deps);
    expect(forged.status).toBe(400);
    expect(body(forged)).toEqual({ error: 'invalid_signature' });
    const unsigned = makeRequest({ method: 'POST', path: '/api/stripe-webhook', body: '{}' });
    expect((await handleWebhook(unsigned, deps)).status).toBe(400);
    expect(store.recordEvent).not.toHaveBeenCalled();
    expect((await handleWebhook(makeRequest({ path: '/api/stripe-webhook' }), deps)).status).toBe(405);
  });

  it('checkout.session.completed links the customer to the account that started the checkout', async () => {
    const { deps, stripe, store, signals } = makeDeps();
    const event = { id: 'evt_test_2', type: 'checkout.session.completed', data: { object: { id: 'cs_test_1', mode: 'subscription' } } };
    const result = await handleWebhook(signedWebhook(event), deps);
    expect(result.status).toBe(200);
    expect(stripe.retrieveCheckoutSession).toHaveBeenCalledWith('cs_test_1');
    expect(store.upsert).toHaveBeenCalledWith(ACTIVE, NOW);
    expect(store.recordEvent).toHaveBeenCalledWith('evt_test_2', 'checkout.session.completed');
    expect(signalsOf(signals)).toEqual([['subscription_status', 'success']]);
  });

  it('a subscription update copies the plan, status, period end and cancel flag (AC8.7.2, AC8.7.3)', async () => {
    const { deps, store } = makeDeps();
    const event = subscriptionEvent('customer.subscription.updated', { cancel_at_period_end: true });
    expect((await handleWebhook(signedWebhook(event), deps)).status).toBe(200);
    expect(store.findByCustomer).toHaveBeenCalledWith('cus_test_1');
    expect(store.upsert).toHaveBeenCalledWith({ ...ACTIVE, planId: 'yearly', cancelAtPeriodEnd: true }, NOW);
  });

  it('customer.subscription.deleted sets the row canceled, but ignores an older subscription', async () => {
    const { deps, store } = makeDeps();
    await handleWebhook(signedWebhook(subscriptionEvent('customer.subscription.deleted', { status: 'canceled' })), deps);
    expect(store.upsert).toHaveBeenCalledWith(expect.objectContaining({ status: 'canceled', stripeSubscriptionId: 'sub_test_1' }), NOW);

    const old = makeDeps();
    const event = subscriptionEvent('customer.subscription.deleted', { id: 'sub_test_0', status: 'canceled' });
    expect((await handleWebhook(signedWebhook(event), old.deps)).status).toBe(200);
    expect(old.store.upsert).not.toHaveBeenCalled();
  });

  it('invoice.payment_failed sets past_due and records a payment failure signal', async () => {
    const { deps, store, signals } = makeDeps();
    const event = { id: 'evt_test_3', type: 'invoice.payment_failed', data: { object: { id: 'in_test_1', customer: 'cus_test_1' } } };
    expect((await handleWebhook(signedWebhook(event), deps)).status).toBe(200);
    expect(store.upsert).toHaveBeenCalledWith({ ...ACTIVE, status: 'past_due' }, NOW);
    expect(signalsOf(signals)).toEqual([['payment', 'failure']]);

    const firstPayment = makeDeps();
    firstPayment.store.findByCustomer.mockResolvedValueOnce({ ok: true, value: { ...ACTIVE, status: 'incomplete' } });
    await handleWebhook(signedWebhook(event), firstPayment.deps);
    expect(firstPayment.store.upsert).not.toHaveBeenCalled();
  });

  it('acknowledges a repeated event id with 200 and writes nothing', async () => {
    const { deps, store } = makeDeps();
    store.recordEvent.mockResolvedValueOnce({ ok: true, value: 'duplicate' });
    const result = await handleWebhook(signedWebhook(subscriptionEvent('customer.subscription.updated')), deps);
    expect(result.status).toBe(200);
    expect(body(result)).toEqual({ received: true, duplicate: true });
    expect(store.upsert).not.toHaveBeenCalled();
  });

  it('acknowledges other event types and a subscription with no account with 200', async () => {
    const { deps, store } = makeDeps();
    const other = await handleWebhook(signedWebhook({ id: 'evt_test_4', type: 'customer.created', data: { object: {} } }), deps);
    expect(other.status).toBe(200);
    store.findByCustomer.mockResolvedValueOnce({ ok: true, value: null });
    expect((await handleWebhook(signedWebhook(subscriptionEvent('customer.subscription.created')), deps)).status).toBe(200);
    expect(store.upsert).not.toHaveBeenCalled();
  });

  it('answers 500 when the database is down, freeing the event id so Stripe\'s retry is processed', async () => {
    const claimFails = makeDeps();
    claimFails.store.recordEvent.mockResolvedValueOnce(STORE_UNAVAILABLE);
    expect((await handleWebhook(signedWebhook(subscriptionEvent('customer.subscription.updated')), claimFails.deps)).status).toBe(500);

    const writeFails = makeDeps();
    writeFails.store.upsert.mockResolvedValueOnce(STORE_UNAVAILABLE);
    const result = await handleWebhook(signedWebhook(subscriptionEvent('customer.subscription.updated')), writeFails.deps);
    expect(result.status).toBe(500);
    expect(writeFails.store.forgetEvent).toHaveBeenCalledWith('evt_test_1');
    expect(signalsOf(writeFails.signals)).toEqual([['subscription_status', 'error']]);
  });
});

/* -------------------------------------------------------------------------- */
/*  Status                                                                    */
/* -------------------------------------------------------------------------- */

function statusRequest(headers: Record<string, string> = {}): WebhookRequest {
  return makeRequest({ path: '/api/subscription-status', headers });
}

describe('handleStatus', () => {
  it('signed out: available and not signed in, after checking both services answer', async () => {
    const { deps, store, stripe } = makeDeps();
    const result = await handleStatus(statusRequest(), deps);
    expect(result.status).toBe(200);
    expect(body(result)).toEqual({ available: true, signedIn: false });
    expect(store.ping).toHaveBeenCalled();
    expect(stripe.ping).toHaveBeenCalled();
    expect(header(result, 'Cache-Control')).toBe('no-store');
  });

  it('signed in and active: the plan, renewal date and no message (AC8.7.1)', async () => {
    const { deps, store } = makeDeps();
    store.findByAccount.mockResolvedValueOnce({ ok: true, value: ACTIVE });
    expect(body(await handleStatus(statusRequest(SIGNED_IN), deps))).toEqual({
      available: true,
      signedIn: true,
      plan: 'monthly',
      status: 'active',
      active: true,
      currentPeriodEnd: PERIOD_END.toISOString(),
      cancelAtPeriodEnd: false,
      message: null,
    });
  });

  it('cancelling: still active, with cancels_on and the end date (AC8.7.3)', async () => {
    const { deps, store } = makeDeps();
    store.findByAccount.mockResolvedValueOnce({ ok: true, value: { ...ACTIVE, cancelAtPeriodEnd: true } });
    expect(body(await handleStatus(statusRequest(SIGNED_IN), deps))).toMatchObject({
      active: true,
      cancelAtPeriodEnd: true,
      currentPeriodEnd: PERIOD_END.toISOString(),
      message: 'cancels_on',
    });
  });

  it('lapsed: inactive with subscription_ended; payment failed: payment_failed (AC8.8.1)', async () => {
    const lapsed = makeDeps();
    lapsed.store.findByAccount.mockResolvedValueOnce({ ok: true, value: { ...ACTIVE, currentPeriodEnd: new Date('2026-11-05T00:00:00.000Z') } });
    expect(body(await handleStatus(statusRequest(SIGNED_IN), lapsed.deps))).toMatchObject({ active: false, message: 'subscription_ended' });

    const failed = makeDeps();
    failed.store.findByAccount.mockResolvedValueOnce({ ok: true, value: { ...ACTIVE, status: 'past_due' } });
    expect(body(await handleStatus(statusRequest(SIGNED_IN), failed.deps))).toMatchObject({ active: true, message: 'payment_failed' });
  });

  it('signed in without a subscription: no plan and inactive', async () => {
    const { deps } = makeDeps();
    expect(body(await handleStatus(statusRequest(SIGNED_IN), deps))).toMatchObject({
      signedIn: true,
      plan: null,
      status: null,
      active: false,
      currentPeriodEnd: null,
      message: null,
    });
  });

  it('an active subscriber gets the same answer while Stripe is down, without asking Stripe', async () => {
    const { deps, store, stripe } = makeDeps();
    store.findByAccount.mockResolvedValueOnce({ ok: true, value: { ...ACTIVE, stripeCustomerId: null, stripeSubscriptionId: null } });
    stripe.ping.mockResolvedValue(STRIPE_UNAVAILABLE);
    const result = await handleStatus(statusRequest(SIGNED_IN), deps);
    expect(result.status).toBe(200);
    expect(body(result)).toMatchObject({ available: true, signedIn: true, plan: 'monthly', active: true });
    expect(stripe.ping).not.toHaveBeenCalled();
  });

  it('a lapsed subscriber still gets 503 while Stripe is down: renewing needs Stripe', async () => {
    const { deps, store, stripe } = makeDeps();
    store.findByAccount.mockResolvedValueOnce({ ok: true, value: { ...ACTIVE, currentPeriodEnd: new Date('2026-11-05T00:00:00.000Z') } });
    stripe.ping.mockResolvedValueOnce(STRIPE_UNAVAILABLE);
    expect((await handleStatus(statusRequest(SIGNED_IN), deps)).status).toBe(503);
  });

  it('answers 503 available:false when the database, Stripe or sign-in service is down (AC8.9.2)', async () => {
    const dbDown = makeDeps();
    dbDown.store.ping.mockResolvedValueOnce(STORE_UNAVAILABLE);
    const result = await handleStatus(statusRequest(), dbDown.deps);
    expect(result.status).toBe(503);
    expect(body(result)).toEqual({ available: false });

    const stripeDown = makeDeps();
    stripeDown.stripe.ping.mockResolvedValueOnce(STRIPE_UNAVAILABLE);
    expect(body(await handleStatus(statusRequest(SIGNED_IN), stripeDown.deps))).toEqual({ available: false });

    const authDown = makeDeps();
    authDown.auth.getUser.mockResolvedValueOnce({ ok: false, reason: 'unavailable' });
    expect((await handleStatus(statusRequest(SIGNED_IN), authDown.deps)).status).toBe(503);
    expect((await handleStatus(makeRequest({ method: 'POST', path: '/api/subscription-status' }), authDown.deps)).status).toBe(405);
  });
});

/* -------------------------------------------------------------------------- */
/*  Portal                                                                    */
/* -------------------------------------------------------------------------- */

function portalRequest(headers: Record<string, string> = SIGNED_IN, origin = SITE_ORIGIN): WebhookRequest {
  return makeRequest({ method: 'POST', path: '/api/billing-portal', headers: { Origin: origin, ...headers } });
}

describe('handlePortal', () => {
  it('signed in: a Customer Portal address returning to the account page (AC8.7.2, AC8.7.3)', async () => {
    const { deps, store, stripe } = makeDeps();
    store.findByAccount.mockResolvedValueOnce({ ok: true, value: ACTIVE });
    const result = await handlePortal(portalRequest(), deps);
    expect(result.status).toBe(200);
    expect(body(result)).toEqual({ url: 'https://billing.stripe.com/p/session/test_1' });
    expect(stripe.createPortalSession).toHaveBeenCalledWith({ customerId: 'cus_test_1', returnUrl: `${SITE_ORIGIN}/account/` });
  });

  it('signed out: 401 session_expired', async () => {
    const { deps, stripe } = makeDeps();
    const result = await handlePortal(portalRequest({}), deps);
    expect(result.status).toBe(401);
    expect(body(result)).toEqual({ error: 'session_expired' });
    expect(stripe.createPortalSession).not.toHaveBeenCalled();
  });

  it('no Stripe customer yet: 404 no_subscription', async () => {
    const { deps } = makeDeps();
    const result = await handlePortal(portalRequest(), deps);
    expect(result.status).toBe(404);
    expect(body(result)).toEqual({ error: 'no_subscription' });
  });

  it('a foreign Origin gets 403, and Stripe down 503 billing_unavailable', async () => {
    const { deps, stripe, store } = makeDeps();
    expect((await handlePortal(portalRequest(SIGNED_IN, 'https://evil.example'), deps)).status).toBe(403);
    store.findByAccount.mockResolvedValueOnce({ ok: true, value: ACTIVE });
    stripe.createPortalSession.mockResolvedValueOnce(STRIPE_UNAVAILABLE);
    const down = await handlePortal(portalRequest(), deps);
    expect(down.status).toBe(503);
    expect(body(down)).toEqual({ error: 'billing_unavailable' });
  });
});
