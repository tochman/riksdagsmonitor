/**
 * @module supabase/functions/_shared/billing/handlers
 * @description Subscription request handlers (unit U6) behind
 * `/api/billing-checkout`, `/api/billing-return`, `/api/stripe-webhook`,
 * `/api/subscription-status` and `/api/billing-portal`.
 *
 * - Checkout needs a signed-in session. It creates a Stripe Checkout session
 *   for the session's own email and account id, never a posted email, and
 *   returns its address; the card is entered on Stripe's page only (AC8.1.2,
 *   AC8.2.1, AC8.2.2). Visitors sign in first through U1's email link.
 * - The return saves the subscription only on the signed-in account that
 *   started the checkout, then opens the members' area, or the "being
 *   confirmed" message (AC8.3.1, AC8.3.3). It never signs anyone in, never
 *   creates an account and never sets session cookies (Step 18a: paying with
 *   someone else's email must not open their account).
 * - The webhook, verified by its signature, keeps the subscription row in
 *   step with Stripe; each event id counts once (AC8.7.2, AC8.7.3).
 * - The status tells the pages the plan, dates and message, or that sign-up
 *   is temporarily unavailable (AC8.7.1, AC8.8.1, AC8.9.2).
 * - The portal opens Stripe's Customer Portal to switch plan or cancel.
 *
 * The session cookies, Origin check and JSON results come from U1
 * (`http.ts`, `accounts/session-cookies.ts`); Stripe, the database,
 * Supabase Auth and the signal store are injected, so the handlers are
 * tested with fakes. Errors use the stable codes in
 * {@link BILLING_ERROR_CODES}; signals never carry an email, customer id or
 * amount.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  ERROR_CODES,
  hasAllowedOrigin,
  jsonResult,
  methodNotAllowed,
  setCookieHeaders,
  type HttpResult,
  type IncomingRequest,
  type Logger,
} from '../http.ts';
import type { AuthPort, AuthUser } from '../accounts/ports.ts';
import { buildSessionCookies, readSessionCookies } from '../accounts/session-cookies.ts';
import { recordSignal, type SignalKind, type SignalOutcome, type SignalStore } from '../ops/signals.ts';
import { parsePlanId, type PlanId } from './plans.ts';
import { isActive, statusMessage } from './status.ts';
import type { SubscriptionRecord, SubscriptionStore } from './store.ts';
import type { StripeCheckoutSession, StripePort } from './stripe.ts';
import { verifyStripeSignature } from './webhook-signature.ts';

/**
 * Stable error codes returned as `{ "error": "<code>" }`. The pages map each
 * to a translated message with a next step, so codes never change meaning.
 */
export const BILLING_ERROR_CODES = {
  invalidPlan: 'invalid_plan',
  alreadySubscribed: 'already_subscribed',
  signupUnavailable: 'signup_unavailable',
  billingUnavailable: 'billing_unavailable',
  noSubscription: 'no_subscription',
  sessionExpired: ERROR_CODES.sessionExpired,
  forbiddenOrigin: ERROR_CODES.forbiddenOrigin,
  missingSession: 'missing_session',
  invalidSignature: 'invalid_signature',
  webhookFailed: 'webhook_failed',
} as const;

export type BillingErrorCode = (typeof BILLING_ERROR_CODES)[keyof typeof BILLING_ERROR_CODES];

/** The `?checkout=` states the Subscribe page shows a message for. */
export type CheckoutState = 'cancelled' | 'confirming' | 'failed' | 'unavailable' | 'signin';

export interface BillingDeps {
  stripe: StripePort;
  store: SubscriptionStore;
  auth: AuthPort;
  signals: SignalStore;
  logger: Logger;
  now: () => Date;
  /** `webhookSecret` is needed by the webhook only; without it every delivery is rejected. */
  config: { siteOrigin: string; webhookSecret?: string };
}

/** The webhook also reads the raw body, which the signature covers. */
export interface WebhookRequest extends IncomingRequest {
  text(): Promise<string>;
}

const MEMBERS_PATH = '/members/';
const SUBSCRIBE_PATH = '/subscribe/';
const ACCOUNT_PATH = '/account/';

function billingError(status: number, code: BillingErrorCode, headers: Array<[string, string]> = []): HttpResult {
  return jsonResult(status, { error: code }, headers);
}

function signal(deps: BillingDeps, kind: SignalKind, outcome: SignalOutcome): Promise<boolean> {
  return recordSignal(deps.signals, { kind, outcome }, deps);
}

/** 303 to a path on the site; the return URL carries a session id, so no referrer. */
function redirect(deps: BillingDeps, path: string, cookies: string[] = []): HttpResult {
  return {
    status: 303,
    headers: [
      ['Location', `${deps.config.siteOrigin}${path}`],
      ['Cache-Control', 'no-store'],
      ['Referrer-Policy', 'no-referrer'],
      ...setCookieHeaders(cookies),
    ],
    body: null,
  };
}

function checkoutRedirect(deps: BillingDeps, state: CheckoutState): HttpResult {
  return redirect(deps, `${SUBSCRIBE_PATH}?checkout=${state}`);
}

export type SessionState =
  | { kind: 'signed_in'; user: AuthUser; cookies: string[] }
  | { kind: 'signed_out' }
  | { kind: 'unavailable' };

/**
 * The visitor's session from U1's cookies. An expired access token is
 * refreshed (the renewed cookies are passed back), because the frame's own
 * `/api/session` refresh may not have run yet. With `refresh: false` (the
 * return, which sets no cookies) an expired access token counts as signed
 * out, because a refresh rotates the refresh token. Also used by U7's
 * saved-searches API.
 */
export async function resolveSession(
  request: IncomingRequest,
  deps: Pick<BillingDeps, 'auth'>,
  options: { refresh: boolean } = { refresh: true },
): Promise<SessionState> {
  const { accessToken, refreshToken } = readSessionCookies(request.headers);
  if (accessToken) {
    const user = await deps.auth.getUser(accessToken);
    if (user.ok) return { kind: 'signed_in', user: user.value, cookies: [] };
    if (user.reason === 'unavailable') return { kind: 'unavailable' };
  }
  if (!refreshToken || !options.refresh) return { kind: 'signed_out' };
  const refreshed = await deps.auth.refreshSession(refreshToken);
  if (refreshed.ok) return { kind: 'signed_in', user: refreshed.value.user, cookies: buildSessionCookies(refreshed.value) };
  return refreshed.reason === 'unavailable' ? { kind: 'unavailable' } : { kind: 'signed_out' };
}

function logUnavailable(deps: BillingDeps, message: string, failure: { detail?: string; status?: number; reason?: string }): void {
  deps.logger.error(message, { reason: failure.reason, detail: failure.detail, status: failure.status });
}

/* -------------------------------------------------------------------------- */
/*  Checkout                                                                  */
/* -------------------------------------------------------------------------- */

async function readPlan(request: IncomingRequest): Promise<PlanId | null> {
  try {
    const parsed: unknown = await request.json();
    return typeof parsed === 'object' && parsed !== null ? parsePlanId((parsed as Record<string, unknown>).plan) : null;
  } catch {
    return null;
  }
}

async function signupUnavailable(deps: BillingDeps, failure: { detail?: string; status?: number; reason?: string }): Promise<HttpResult> {
  logUnavailable(deps, 'billing_checkout_unavailable', failure);
  await signal(deps, 'checkout', 'error');
  return billingError(503, BILLING_ERROR_CODES.signupUnavailable);
}

/**
 * `POST /api/billing-checkout` with `{ plan }`, for a signed-in visitor only:
 * anyone else gets 401 `session_expired` before any lookup, so no email can
 * be paid for or probed. Checkout gets the session's own email and account
 * id; any other posted field is ignored. An account whose subscription is
 * active gets 409 `already_subscribed` (AC8.8.1).
 */
export async function handleCheckout(request: IncomingRequest, deps: BillingDeps): Promise<HttpResult> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  if (!hasAllowedOrigin(request, deps.config.siteOrigin)) return billingError(403, BILLING_ERROR_CODES.forbiddenOrigin);
  const session = await resolveSession(request, deps);
  if (session.kind === 'signed_out') return billingError(401, BILLING_ERROR_CODES.sessionExpired);
  if (session.kind === 'unavailable') return signupUnavailable(deps, { reason: 'auth_unavailable' });
  const plan = await readPlan(request);
  if (!plan) return billingError(400, BILLING_ERROR_CODES.invalidPlan);
  const existing = await deps.store.findByAccount(session.user.id);
  if (!existing.ok) return signupUnavailable(deps, existing);
  if (isActive(existing.value, deps.now())) {
    await signal(deps, 'checkout', 'failure');
    return billingError(409, BILLING_ERROR_CODES.alreadySubscribed);
  }
  return createCheckout(deps, { plan, user: session.user, cookies: session.cookies, existing: existing.value });
}

async function createCheckout(
  deps: BillingDeps,
  input: { plan: PlanId; user: AuthUser; cookies: string[]; existing: SubscriptionRecord | null },
): Promise<HttpResult> {
  const { siteOrigin } = deps.config;
  const customerId = input.existing?.stripeCustomerId ?? undefined;
  const created = await deps.stripe.createCheckoutSession({
    planId: input.plan,
    email: input.user.email,
    accountId: input.user.id,
    ...(customerId ? { customerId } : {}),
    successUrl: `${siteOrigin}/api/billing-return?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${siteOrigin}${SUBSCRIBE_PATH}?checkout=cancelled`,
  });
  if (!created.ok) return signupUnavailable(deps, created);
  await signal(deps, 'checkout', 'success');
  return jsonResult(200, { url: created.value.url }, setCookieHeaders(input.cookies));
}

/* -------------------------------------------------------------------------- */
/*  Saving a completed checkout on its account (return and webhook)           */
/* -------------------------------------------------------------------------- */

type LinkResult =
  | { ok: true; record: SubscriptionRecord }
  | { ok: false; reason: 'unusable' | 'unavailable'; detail: string };

/**
 * Saves a completed checkout's subscription on `accountId`, the account that
 * started it (`client_reference_id`). Callers check that id first.
 */
async function linkCheckout(session: StripeCheckoutSession, accountId: string, deps: BillingDeps): Promise<LinkResult> {
  const sub = session.subscription;
  const customerId = session.customerId ?? sub?.customerId ?? null;
  const planId = sub?.planId ?? session.planId;
  if (!customerId || !planId) return { ok: false, reason: 'unusable', detail: 'session without customer or plan' };
  const record: SubscriptionRecord = {
    accountId,
    planId,
    status: sub?.status ?? 'incomplete',
    currentPeriodEnd: sub?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false,
    stripeCustomerId: customerId,
    stripeSubscriptionId: sub?.id ?? null,
  };
  const saved = await deps.store.upsert(record, deps.now());
  if (!saved.ok) return { ok: false, reason: 'unavailable', detail: saved.detail };
  return { ok: true, record };
}

/* -------------------------------------------------------------------------- */
/*  Return                                                                    */
/* -------------------------------------------------------------------------- */

async function returnFailed(deps: BillingDeps, state: 'failed' | 'unavailable', detail: Record<string, unknown>): Promise<HttpResult> {
  deps.logger.error(state === 'failed' ? 'billing_return_failed' : 'billing_return_unavailable', detail);
  await signal(deps, 'payment', state === 'failed' ? 'failure' : 'error');
  return checkoutRedirect(deps, state);
}

/**
 * `GET /api/billing-return?session_id=…`, Stripe's success URL, for the
 * signed-in visitor who started the checkout. It never signs anyone in,
 * creates an account or sets cookies:
 * - signed out (or an expired access token) goes to `?checkout=signin`;
 * - a session started by another account (`client_reference_id`) is refused;
 * - a complete session is saved on the visitor's account, then the members'
 *   area opens (AC8.3.1), or the Subscribe page says the payment is being
 *   confirmed until the webhook confirms it (AC8.3.3).
 * The `return:<session id>` record counts the payment once; it is kept, so
 * a replayed address redirects again without counting it twice.
 */
export async function handleReturn(request: IncomingRequest, deps: BillingDeps): Promise<HttpResult> {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  const sessionId = new URL(request.url).searchParams.get('session_id');
  if (!sessionId) return billingError(400, BILLING_ERROR_CODES.missingSession);
  const visitor = await resolveSession(request, deps, { refresh: false });
  if (visitor.kind === 'unavailable') return returnFailed(deps, 'unavailable', { reason: 'auth_unavailable' });
  if (visitor.kind === 'signed_out') return checkoutRedirect(deps, 'signin');
  const retrieved = await deps.stripe.retrieveCheckoutSession(sessionId);
  if (!retrieved.ok) {
    const state = retrieved.reason === 'unavailable' ? 'unavailable' : 'failed';
    return returnFailed(deps, state, { reason: retrieved.reason, status: retrieved.status });
  }
  if (retrieved.value.status !== 'complete') return returnFailed(deps, 'failed', { reason: `session_${retrieved.value.status}` });
  if (retrieved.value.clientReferenceId !== visitor.user.id) {
    deps.logger.error('billing_return_account_mismatch', { hasReference: retrieved.value.clientReferenceId !== null });
    await signal(deps, 'payment', 'failure');
    return checkoutRedirect(deps, 'failed');
  }
  const linked = await linkCheckout(retrieved.value, visitor.user.id, deps);
  if (!linked.ok) return returnFailed(deps, linked.reason === 'unusable' ? 'failed' : 'unavailable', { detail: linked.detail });
  const destination = isActive(linked.record, deps.now()) ? MEMBERS_PATH : `${SUBSCRIBE_PATH}?checkout=confirming`;
  const claimed = await deps.store.recordEvent(`return:${sessionId}`, 'checkout.return');
  // The subscription is saved; a failed claim only loses the signal.
  if (!claimed.ok) deps.logger.error('billing_return_claim_failed', { detail: claimed.detail });
  else if (claimed.value === 'recorded') await signal(deps, 'payment', 'success');
  return redirect(deps, destination);
}

/* -------------------------------------------------------------------------- */
/*  Webhook                                                                   */
/* -------------------------------------------------------------------------- */

interface StripeEvent {
  id: string;
  type: string;
  object: Record<string, unknown>;
}

type ApplyOutcome = 'applied' | 'ignored' | 'unavailable';

function parseEvent(payload: string): StripeEvent | null {
  try {
    const event = JSON.parse(payload) as { id?: unknown; type?: unknown; data?: { object?: unknown } };
    const object = event.data?.object;
    if (typeof event.id !== 'string' || typeof event.type !== 'string' || typeof object !== 'object' || object === null) return null;
    return { id: event.id, type: event.type, object: object as Record<string, unknown> };
  } catch {
    return null;
  }
}

function idOf(value: unknown): string | null {
  if (typeof value === 'string' && value !== '') return value;
  const id = typeof value === 'object' && value !== null ? (value as { id?: unknown }).id : null;
  return typeof id === 'string' && id !== '' ? id : null;
}

async function applyCheckoutCompleted(object: Record<string, unknown>, deps: BillingDeps): Promise<ApplyOutcome> {
  const sessionId = idOf(object.id);
  if (!sessionId || object.mode !== 'subscription') return 'ignored';
  // The payload's subscription is only an id; fetch the session with it.
  const retrieved = await deps.stripe.retrieveCheckoutSession(sessionId);
  if (!retrieved.ok) return retrieved.reason === 'unavailable' ? 'unavailable' : 'ignored';
  // Only checkouts started by a signed-in account are linked; no account is ever created here.
  const accountId = retrieved.value.clientReferenceId;
  if (!accountId) {
    deps.logger.error('stripe_webhook_checkout_without_account', { type: 'checkout.session.completed' });
    return 'ignored';
  }
  const linked = await linkCheckout(retrieved.value, accountId, deps);
  if (linked.ok) return 'applied';
  deps.logger.error('stripe_webhook_link_failed', { reason: linked.reason, detail: linked.detail });
  return linked.reason === 'unavailable' ? 'unavailable' : 'ignored';
}

async function applySubscriptionChange(object: Record<string, unknown>, deleted: boolean, deps: BillingDeps): Promise<ApplyOutcome> {
  const sub = deps.stripe.readSubscription(object);
  if (!sub) return 'ignored';
  const existing = await deps.store.findByCustomer(sub.customerId);
  if (!existing.ok) return 'unavailable';
  // No account yet: linking the checkout fetches the current state anyway.
  if (!existing.value) return 'ignored';
  // The end of an older subscription must not cancel the current one.
  if (deleted && existing.value.stripeSubscriptionId && existing.value.stripeSubscriptionId !== sub.id) return 'ignored';
  const record: SubscriptionRecord = {
    ...existing.value,
    planId: sub.planId ?? existing.value.planId,
    status: deleted ? 'canceled' : sub.status,
    currentPeriodEnd: sub.currentPeriodEnd ?? existing.value.currentPeriodEnd,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    stripeSubscriptionId: sub.id,
  };
  const saved = await deps.store.upsert(record, deps.now());
  return saved.ok ? 'applied' : 'unavailable';
}

/**
 * A failed renewal marks a running subscription `past_due` (it stays active
 * to the period end). A failed first payment leaves `incomplete` alone, so
 * it never grants access.
 */
async function applyPaymentFailed(object: Record<string, unknown>, deps: BillingDeps): Promise<ApplyOutcome> {
  const customerId = idOf(object.customer);
  if (!customerId) return 'ignored';
  const existing = await deps.store.findByCustomer(customerId);
  if (!existing.ok) return 'unavailable';
  await signal(deps, 'payment', 'failure');
  const current = existing.value;
  if (!current || !['active', 'trialing', 'past_due'].includes(current.status)) return 'ignored';
  const saved = await deps.store.upsert({ ...current, status: 'past_due' }, deps.now());
  return saved.ok ? 'applied' : 'unavailable';
}

function applyEvent(event: StripeEvent, deps: BillingDeps): Promise<ApplyOutcome> {
  switch (event.type) {
    case 'checkout.session.completed':
      return applyCheckoutCompleted(event.object, deps);
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      return applySubscriptionChange(event.object, false, deps);
    case 'customer.subscription.deleted':
      return applySubscriptionChange(event.object, true, deps);
    case 'invoice.payment_failed':
      return applyPaymentFailed(event.object, deps);
    default:
      return Promise.resolve('ignored');
  }
}

async function webhookFailed(deps: BillingDeps, event: StripeEvent, forget: boolean): Promise<HttpResult> {
  deps.logger.error('stripe_webhook_unavailable', { type: event.type });
  if (forget) {
    const forgotten = await deps.store.forgetEvent(event.id);
    if (!forgotten.ok) deps.logger.error('stripe_webhook_forget_failed', { type: event.type, detail: forgotten.detail });
  }
  await signal(deps, 'subscription_status', 'error');
  return billingError(500, BILLING_ERROR_CODES.webhookFailed);
}

/**
 * `POST /api/stripe-webhook`, called by Stripe. A wrong or stale signature
 * gets 400. Each event id is recorded once, so a repeated delivery is
 * acknowledged and ignored; when the database or Stripe is down the answer
 * is 500 and the record is removed again, so Stripe's retry is processed.
 */
export async function handleWebhook(request: WebhookRequest, deps: BillingDeps): Promise<HttpResult> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const payload = await request.text();
  const signed = await verifyStripeSignature(payload, request.headers.get('Stripe-Signature'), deps.config.webhookSecret ?? '', deps.now());
  const event = signed ? parseEvent(payload) : null;
  if (!event) return billingError(400, BILLING_ERROR_CODES.invalidSignature);
  const claimed = await deps.store.recordEvent(event.id, event.type);
  if (!claimed.ok) return webhookFailed(deps, event, false);
  if (claimed.value === 'duplicate') return jsonResult(200, { received: true, duplicate: true });
  const outcome = await applyEvent(event, deps);
  if (outcome === 'unavailable') return webhookFailed(deps, event, true);
  if (outcome === 'applied' && event.type !== 'invoice.payment_failed') await signal(deps, 'subscription_status', 'success');
  return jsonResult(200, { received: true });
}

/* -------------------------------------------------------------------------- */
/*  Status                                                                    */
/* -------------------------------------------------------------------------- */

function statusUnavailable(deps: BillingDeps, failure: { detail?: string; status?: number; reason?: string }): HttpResult {
  logUnavailable(deps, 'subscription_status_unavailable', failure);
  return jsonResult(503, { available: false });
}

function statusBody(record: SubscriptionRecord | null, now: Date): Record<string, unknown> {
  return {
    available: true,
    signedIn: true,
    plan: record?.planId ?? null,
    status: record?.status ?? null,
    active: isActive(record, now),
    currentPeriodEnd: record?.currentPeriodEnd ? record.currentPeriodEnd.toISOString() : null,
    cancelAtPeriodEnd: record?.cancelAtPeriodEnd ?? false,
    message: statusMessage(record, now),
  };
}

/**
 * `GET /api/subscription-status`. An active subscriber gets the plan,
 * status, dates and message from the database alone, so a Stripe outage
 * never closes the dashboards they pay for (AC8.7.1, AC8.8.1). For everyone
 * else, who may want to subscribe, Stripe must answer too; if not, the
 * Subscribe page says sign-up is temporarily unavailable (503
 * `{ available: false }`, AC8.9.2).
 */
export async function handleStatus(request: IncomingRequest, deps: BillingDeps): Promise<HttpResult> {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  const session = await resolveSession(request, deps);
  if (session.kind === 'unavailable') return statusUnavailable(deps, { reason: 'auth_unavailable' });
  const stored = session.kind === 'signed_in' ? await deps.store.findByAccount(session.user.id) : await deps.store.ping();
  if (!stored.ok) return statusUnavailable(deps, stored);
  if (!isActive(stored.value, deps.now())) {
    const stripe = await deps.stripe.ping();
    if (!stripe.ok) return statusUnavailable(deps, stripe);
  }
  if (session.kind === 'signed_out') return jsonResult(200, { available: true, signedIn: false });
  return jsonResult(200, statusBody(stored.value, deps.now()), setCookieHeaders(session.cookies));
}

/* -------------------------------------------------------------------------- */
/*  Portal                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * `POST /api/billing-portal`. Opens Stripe's Customer Portal, where the
 * subscriber switches between monthly and yearly or cancels at the period
 * end, and comes back to the account page (AC8.7.2, AC8.7.3).
 */
export async function handlePortal(request: IncomingRequest, deps: BillingDeps): Promise<HttpResult> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  if (!hasAllowedOrigin(request, deps.config.siteOrigin)) return billingError(403, BILLING_ERROR_CODES.forbiddenOrigin);
  const session = await resolveSession(request, deps);
  if (session.kind === 'signed_out') return billingError(401, BILLING_ERROR_CODES.sessionExpired);
  if (session.kind === 'unavailable') return portalUnavailable(deps, { reason: 'auth_unavailable' });
  const stored = await deps.store.findByAccount(session.user.id);
  if (!stored.ok) return portalUnavailable(deps, stored);
  const customerId = stored.value?.stripeCustomerId;
  if (!customerId) return billingError(404, BILLING_ERROR_CODES.noSubscription);
  const portal = await deps.stripe.createPortalSession({ customerId, returnUrl: `${deps.config.siteOrigin}${ACCOUNT_PATH}` });
  if (!portal.ok) return portalUnavailable(deps, portal);
  return jsonResult(200, { url: portal.value.url }, setCookieHeaders(session.cookies));
}

function portalUnavailable(deps: BillingDeps, failure: { detail?: string; status?: number; reason?: string }): HttpResult {
  logUnavailable(deps, 'billing_portal_unavailable', failure);
  return billingError(503, BILLING_ERROR_CODES.billingUnavailable);
}
