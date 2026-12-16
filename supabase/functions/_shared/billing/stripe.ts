/**
 * @module supabase/functions/_shared/billing/stripe
 * @description The `StripePort` the billing handlers use (unit U6) and its
 * adapter over Stripe's REST API with plain `fetch`: no Stripe SDK, so no
 * npm dependency. Requests are form-encoded with Stripe's bracket keys
 * (`line_items[0][price]`), carry the secret key and the API version
 * pinned in {@link STRIPE_API_VERSION}, and every answer becomes a typed
 * result: 404 `not_found`, other 4xx `invalid`, and network failures, 429
 * and 5xx `unavailable` (NFR8).
 *
 * Checkout sessions use subscription mode with Stripe Tax and a required
 * billing address (AC8.2.2); card details are entered on Stripe's own page
 * and never reach the site (AC8.2.1).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { parsePlanId, type PlanId } from './plans.ts';
import { isSubscriptionStatus, type SubscriptionStatus } from './status.ts';

export const STRIPE_API_BASE = 'https://api.stripe.com/v1';

/**
 * The Stripe API version every request asks for. The webhook endpoint in
 * the Stripe dashboard should use the same version; {@link parseSubscription}
 * also reads the newer shape that moved `current_period_end` onto the
 * subscription item.
 */
export const STRIPE_API_VERSION = '2024-06-20';

export type StripeFailureReason = 'unavailable' | 'not_found' | 'invalid';

export type StripeResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: StripeFailureReason; status: number; code?: string };

/** The Stripe price id of each plan, from the `STRIPE_PRICE_*` secrets. */
export type PriceIds = Readonly<Record<PlanId, string>>;

export interface StripeSubscription {
  id: string;
  customerId: string;
  status: SubscriptionStatus;
  /** `null` when the price is neither of ours nor monthly or yearly. */
  planId: PlanId | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
}

export interface StripeCheckoutSession {
  id: string;
  status: 'open' | 'complete' | 'expired';
  customerId: string | null;
  email: string | null;
  clientReferenceId: string | null;
  /** The plan chosen at checkout (session metadata). */
  planId: PlanId | null;
  subscription: StripeSubscription | null;
}

export interface CheckoutRequest {
  planId: PlanId;
  successUrl: string;
  cancelUrl: string;
  /** The signed-in account's email; locked on Stripe's page when no customer is known yet. */
  email: string;
  customerId?: string;
  /** The signed-in account that starts the checkout, sent as `client_reference_id`. */
  accountId: string;
}

export interface StripePort {
  createCheckoutSession(request: CheckoutRequest): Promise<StripeResult<{ id: string; url: string }>>;
  retrieveCheckoutSession(id: string): Promise<StripeResult<StripeCheckoutSession>>;
  createPortalSession(request: { customerId: string; returnUrl: string }): Promise<StripeResult<{ url: string }>>;
  /** A cheap read (the monthly price) that tells whether Stripe answers. */
  ping(): Promise<StripeResult<null>>;
  /**
   * Cancels a subscription at once (`DELETE /v1/subscriptions/:id`), used by
   * U8's account deletion. A subscription that is already cancelled or gone
   * counts as cancelled.
   */
  cancelSubscription(subscriptionId: string): Promise<StripeResult<'canceled'>>;
  /** Reads a subscription object from a webhook payload with this account's price ids. */
  readSubscription(raw: unknown): StripeSubscription | null;
}

export type FormValue = string | number | boolean | null | undefined | FormValue[] | { [key: string]: FormValue };

/** The parts of `fetch` the adapter uses; Web `fetch` satisfies it. */
export type FetchLike = (
  url: string,
  init: { method: 'GET' | 'POST' | 'DELETE'; headers: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

function appendForm(params: URLSearchParams, key: string, value: FormValue): void {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => appendForm(params, `${key}[${index}]`, item));
  } else if (typeof value === 'object') {
    for (const [name, item] of Object.entries(value)) appendForm(params, `${key}[${name}]`, item);
  } else {
    params.append(key, String(value));
  }
}

/** Form-encodes nested parameters with Stripe's bracket keys; `undefined` and `null` are left out. */
export function encodeForm(values: Record<string, FormValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) appendForm(params, key, value);
  return params.toString();
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

/** A Stripe id field that may be expanded into an object with an `id`. */
function idOf(value: unknown): string | null {
  return asString(value) ?? asString(asRecord(value)?.id);
}

function secondsToDate(value: unknown): Date | null {
  return typeof value === 'number' && Number.isFinite(value) ? new Date(value * 1000) : null;
}

function planFromItem(item: Record<string, unknown> | null, prices: PriceIds): PlanId | null {
  const price = asRecord(item?.price);
  const priceId = asString(price?.id);
  for (const planId of Object.keys(prices) as PlanId[]) if (prices[planId] === priceId) return planId;
  const interval = asRecord(price?.recurring)?.interval;
  if (interval === 'month') return 'monthly';
  if (interval === 'year') return 'yearly';
  return null;
}

/**
 * Reads a Stripe subscription object (API response or webhook payload).
 * The plan comes from our price ids, else from the price's interval; the
 * period end from the subscription, else from its first item (newer API
 * versions). Returns `null` for anything that is not a readable subscription.
 */
export function parseSubscription(raw: unknown, prices: PriceIds): StripeSubscription | null {
  const sub = asRecord(raw);
  const id = asString(sub?.id);
  const customerId = idOf(sub?.customer);
  if (!sub || !id || !customerId || !isSubscriptionStatus(sub.status)) return null;
  const items = asRecord(sub.items)?.data;
  const item = Array.isArray(items) ? asRecord(items[0]) : null;
  return {
    id,
    customerId,
    status: sub.status,
    planId: planFromItem(item, prices),
    currentPeriodEnd: secondsToDate(sub.current_period_end) ?? secondsToDate(item?.current_period_end),
    cancelAtPeriodEnd: sub.cancel_at_period_end === true || typeof sub.cancel_at === 'number',
  };
}

function parseCheckoutSession(raw: unknown, prices: PriceIds): StripeCheckoutSession | null {
  const session = asRecord(raw);
  const id = asString(session?.id);
  const status = session?.status;
  if (!session || !id || (status !== 'open' && status !== 'complete' && status !== 'expired')) return null;
  const metadataPlan = asRecord(session.metadata)?.plan_id;
  return {
    id,
    status,
    customerId: idOf(session.customer),
    email: asString(asRecord(session.customer_details)?.email) ?? asString(session.customer_email),
    clientReferenceId: asString(session.client_reference_id),
    planId: parsePlanId(metadataPlan),
    subscription: parseSubscription(session.subscription, prices),
  };
}

function failureFor(status: number, body: unknown): StripeResult<never> {
  const code = asString(asRecord(asRecord(body)?.error)?.code) ?? undefined;
  const reason: StripeFailureReason =
    status === 404 ? 'not_found' : status === 429 || status >= 500 ? 'unavailable' : 'invalid';
  return code ? { ok: false, reason, status, code } : { ok: false, reason, status };
}

const UNREADABLE: StripeResult<never> = { ok: false, reason: 'unavailable', status: 0 };

export function createStripeFetchPort(options: {
  secretKey: string;
  prices: PriceIds;
  fetchFn?: FetchLike;
}): StripePort {
  const { secretKey, prices } = options;
  const fetchFn: FetchLike = options.fetchFn ?? ((url, init) => fetch(url, init));

  async function call<T>(
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    parse: (body: unknown) => T | null,
    form?: Record<string, FormValue>,
  ): Promise<StripeResult<T>> {
    const headers: Record<string, string> = { Authorization: `Bearer ${secretKey}`, 'Stripe-Version': STRIPE_API_VERSION };
    if (form) headers['Content-Type'] = 'application/x-www-form-urlencoded';
    let response: Awaited<ReturnType<FetchLike>>;
    let body: unknown;
    try {
      response = await fetchFn(`${STRIPE_API_BASE}${path}`, { method, headers, body: form ? encodeForm(form) : undefined });
      body = await response.json();
    } catch {
      return UNREADABLE;
    }
    if (!response.ok) return failureFor(response.status, body);
    const value = parse(body);
    return value === null ? UNREADABLE : { ok: true, value };
  }

  const withUrl = (body: unknown): { id: string; url: string } | null => {
    const id = asString(asRecord(body)?.id);
    const url = asString(asRecord(body)?.url);
    return id && url ? { id, url } : null;
  };

  return {
    createCheckoutSession: (request) =>
      call('POST', '/checkout/sessions', withUrl, {
        mode: 'subscription',
        line_items: [{ price: prices[request.planId], quantity: 1 }],
        automatic_tax: { enabled: true },
        billing_address_collection: 'required',
        customer: request.customerId,
        customer_update: request.customerId ? { address: 'auto' } : undefined,
        customer_email: request.customerId ? undefined : request.email,
        client_reference_id: request.accountId,
        metadata: { plan_id: request.planId },
        success_url: request.successUrl,
        cancel_url: request.cancelUrl,
      }),

    retrieveCheckoutSession: (id) =>
      call('GET', `/checkout/sessions/${encodeURIComponent(id)}?expand%5B%5D=subscription`, (body) =>
        parseCheckoutSession(body, prices)),

    createPortalSession: (request) =>
      call('POST', '/billing_portal/sessions', (body) => {
        const url = asString(asRecord(body)?.url);
        return url ? { url } : null;
      }, { customer: request.customerId, return_url: request.returnUrl }),

    ping: async () => {
      const result = await call('GET', `/prices/${encodeURIComponent(prices.monthly)}`, (body) =>
        asRecord(body) ? true : null);
      return result.ok ? { ok: true, value: null } : result;
    },

    readSubscription: (raw) => parseSubscription(raw, prices),

    cancelSubscription: async (subscriptionId) => {
      const result = await call('DELETE', `/subscriptions/${encodeURIComponent(subscriptionId)}`, (body) =>
        asRecord(body) ? ('canceled' as const) : null);
      // Already cancelled or deleted: Stripe answers 404, or 400 `resource_missing`.
      if (!result.ok && (result.reason === 'not_found' || (result.reason === 'invalid' && result.code === 'resource_missing'))) {
        return { ok: true, value: 'canceled' };
      }
      return result;
    },
  };
}

/**
 * The Stripe port from the `STRIPE_*` secrets. While one of them is not set
 * (billing is not set up yet), every call is `unavailable` and nothing is
 * sent to Stripe, so a function that can answer without Stripe still starts.
 */
export function createStripePortFromEnv(getEnv: (name: string) => string | undefined, fetchFn?: FetchLike): StripePort {
  const [secretKey, monthly, yearly] = ['STRIPE_SECRET_KEY', 'STRIPE_PRICE_MONTHLY', 'STRIPE_PRICE_YEARLY'].map((name) => getEnv(name)?.trim());
  if (secretKey && monthly && yearly) return createStripeFetchPort({ secretKey, prices: { monthly, yearly }, fetchFn });
  const notSetUp: FetchLike = () => Promise.reject(new Error('Stripe is not set up'));
  return createStripeFetchPort({ secretKey: '', prices: { monthly: '', yearly: '' }, fetchFn: notSetUp });
}
