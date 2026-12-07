/**
 * @module Billing/Api
 * @description The browser side of the billing endpoints (unit U6): reading
 * `GET /api/subscription-status`, posting `POST /api/billing-checkout` and
 * `POST /api/billing-portal`, asking U1's `POST /api/auth-sign-in` for a
 * sign-in link (people sign in before paying), and the shared helpers the Subscribe and
 * account pages use: the notice box, price and date formatting, the sign-in
 * link, and the check that only Stripe or this site is ever navigated to.
 * Every call sends the session cookies (`credentials: 'include'`) and never
 * throws: a network failure is reported as "unavailable".
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { t } from '../i18n/index.js';

/** The `fetch` the billing pages use; tests pass a stub. */
export type BillingFetch = (url: string, init?: RequestInit) => Promise<Response>;

/** The browser's own `fetch`, called late so a test or polyfill can replace it. */
export const defaultFetch: BillingFetch = (url, init) => fetch(url, init);

/** Leave the page for `url`. */
export function defaultNavigate(url: string): void {
  window.location.assign(url);
}

export const STATUS_ENDPOINT = '/api/subscription-status';
export const CHECKOUT_ENDPOINT = '/api/billing-checkout';
export const PORTAL_ENDPOINT = '/api/billing-portal';
/** U1's endpoint that emails a sign-in link. */
export const SIGN_IN_ENDPOINT = '/api/auth-sign-in';

export const SUBSCRIBE_PATH = '/subscribe/';
export const MEMBERS_PATH = '/members/';
export const ACCOUNT_PATH = '/account/';

export type PlanId = 'monthly' | 'yearly';

/** The status message keys `subscription-status` returns. */
export type StatusMessage = 'payment_failed' | 'cancels_on' | 'subscription_ended';

/** What `subscription-status` says about the visitor. */
export type StatusView =
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'signed_out' }
  | {
      readonly kind: 'signed_in';
      readonly plan: PlanId | null;
      readonly status: string | null;
      readonly active: boolean;
      readonly currentPeriodEnd: string | null;
      readonly cancelAtPeriodEnd: boolean;
      readonly message: StatusMessage | null;
    };

/** The result of a POST that should answer with an address to go to. */
export type RedirectResult =
  | { readonly ok: true; readonly url: string }
  | { readonly ok: false; readonly status: number; readonly error: string | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function parsePlan(value: unknown): PlanId | null {
  return value === 'monthly' || value === 'yearly' ? value : null;
}

function parseMessage(value: unknown): StatusMessage | null {
  return value === 'payment_failed' || value === 'cancels_on' || value === 'subscription_ended' ? value : null;
}

/** Read the visitor's subscription status. */
export async function fetchStatus(fetchFn: BillingFetch): Promise<StatusView> {
  let response: Response;
  try {
    response = await fetchFn(STATUS_ENDPOINT, { method: 'GET', credentials: 'include', headers: { Accept: 'application/json' } });
  } catch {
    return { kind: 'unavailable' };
  }
  if (!response.ok) return { kind: 'unavailable' };
  const body = await readJson(response);
  if (!isRecord(body) || body.available !== true) return { kind: 'unavailable' };
  if (body.signedIn !== true) return { kind: 'signed_out' };
  return {
    kind: 'signed_in',
    plan: parsePlan(body.plan),
    status: typeof body.status === 'string' ? body.status : null,
    active: body.active === true,
    currentPeriodEnd: typeof body.currentPeriodEnd === 'string' ? body.currentPeriodEnd : null,
    cancelAtPeriodEnd: body.cancelAtPeriodEnd === true,
    message: parseMessage(body.message),
  };
}

/** POST `body` as JSON and read the `{ url }` answer. */
export async function postForRedirect(fetchFn: BillingFetch, endpoint: string, body: unknown): Promise<RedirectResult> {
  let response: Response;
  try {
    response = await fetchFn(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, status: 0, error: null };
  }
  const json = await readJson(response);
  if (response.ok && isRecord(json) && typeof json.url === 'string') return { ok: true, url: json.url };
  const error = isRecord(json) && typeof json.error === 'string' ? json.error : null;
  return { ok: false, status: response.ok ? 502 : response.status, error };
}

/** What happened to a sign-in link request. */
export type SignInLinkResult = 'sent' | 'invalid_email' | 'unavailable';

/**
 * Ask U1 to email a sign-in link that comes back to `returnTo` (a path on
 * this site). U1 answers 202 whether or not the email has an account.
 */
export async function requestSignInLink(fetchFn: BillingFetch, email: string, returnTo: string): Promise<SignInLinkResult> {
  let response: Response;
  try {
    response = await fetchFn(SIGN_IN_ENDPOINT, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email, returnTo }),
    });
  } catch {
    return 'unavailable';
  }
  if (response.ok) return 'sent';
  const json = await readJson(response);
  return isRecord(json) && json.error === 'invalid_email' ? 'invalid_email' : 'unavailable';
}

/**
 * Whether the pages may go to `url`: an `https` Stripe address
 * (`checkout.stripe.com`, `billing.stripe.com`), or this site's own origin.
 * Anything else (another site, `javascript:`) is refused.
 */
export function isAllowedRedirect(url: string, origin: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.origin === origin) return true;
  return parsed.protocol === 'https:' && (parsed.hostname === 'checkout.stripe.com' || parsed.hostname === 'billing.stripe.com');
}

/** The sign-in page, coming back to `returnTo` afterwards. */
export function signInHref(returnTo: string): string {
  return `/sign-in/?returnTo=${encodeURIComponent(returnTo)}`;
}

/** A link shown under a notice: its address and the key of its text. */
export interface NoticeLink {
  readonly href: string;
  readonly labelKey: string;
}

/** Show `text` in the notice box, with an optional link as the next step. */
export function showNotice(box: HTMLElement, tone: 'info' | 'error', text: string, link?: NoticeLink): void {
  const paragraph = document.createElement('p');
  paragraph.textContent = text;
  const children: Node[] = [paragraph];
  if (link) {
    const next = document.createElement('p');
    const anchor = document.createElement('a');
    anchor.href = link.href;
    anchor.textContent = t(link.labelKey);
    next.append(anchor);
    children.push(next);
  }
  box.replaceChildren(...children);
  box.setAttribute('data-rm-tone', tone);
  // An error is announced at once; anything else politely (as the dashboard gate does).
  box.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  box.hidden = false;
}

/** Empty and hide the notice box. */
export function hideNotice(box: HTMLElement): void {
  box.replaceChildren();
  box.removeAttribute('data-rm-tone');
  box.setAttribute('role', 'status');
  box.hidden = true;
}

/** A whole-euro price in the interface language, for example `€9` or `9 €`. */
export function formatPrice(amountEur: number, language: string): string {
  try {
    return new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amountEur);
  } catch {
    return `€${amountEur}`;
  }
}

/** A date in the interface language, for example `January 5, 2027`; the raw value if it is not a date. */
export function formatDate(iso: string, language: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** Fill every `[data-rm-price-eur]` element with its price text in the interface language. */
export function renderPrices(root: ParentNode, language: string): void {
  root.querySelectorAll<HTMLElement>('[data-rm-price-eur]').forEach((el) => {
    const amount = Number(el.getAttribute('data-rm-price-eur'));
    const key = el.getAttribute('data-rm-price-key');
    if (!Number.isFinite(amount) || !key) return;
    el.textContent = t(key, { price: formatPrice(amount, language), interpolation: { escapeValue: false } });
  });
}
