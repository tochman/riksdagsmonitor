/**
 * @module Billing/Subscribe
 * @description The Subscribe page's behaviour (unit U6, US8.1–US8.3). People
 * sign in before they pay (Step 18a), so nobody can pay with someone else's
 * email and come back signed in to that account:
 *  - prints both prices in the interface language (AC8.1.1);
 *  - signed out, the form asks for an email and posts it to U1's
 *    `/api/auth-sign-in` with `returnTo=/subscribe/?plan=<plan>`, then says
 *    to check the email; the link brings the person back signed in;
 *  - signed in, Continue posts only the chosen plan and goes to the returned
 *    Stripe Checkout address (AC8.1.2); back from the link with `?plan=`, it
 *    starts that checkout at once;
 *  - an active subscriber is pointed to the members' area (409 says the same,
 *    AC8.8.1); when the status does not answer, sign-up is temporarily
 *    unavailable and the form is disabled (AC8.9.2);
 *  - shows the message for a `?checkout=` return, each with a next step
 *    (AC8.2.3, AC8.8.1);
 *  - for `?checkout=confirming` (and `signin` once signed in), polls the
 *    status every 3 s and opens the members' area once the subscription is
 *    active, giving up after 2 minutes with a "still being confirmed"
 *    message (AC8.3.3).
 *
 * Loaded lazily by `src/browser/main.ts` into `#billing-subscribe`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { currentLanguage, t } from '../i18n/index.js';
import { logger } from '../shared/logger.js';
import {
  CHECKOUT_ENDPOINT,
  MEMBERS_PATH,
  SUBSCRIBE_PATH,
  defaultFetch,
  defaultNavigate,
  fetchStatus,
  hideNotice,
  isAllowedRedirect,
  postForRedirect,
  renderPrices,
  requestSignInLink,
  showNotice,
  type BillingFetch,
  type PlanId,
  type StatusView,
} from './api.js';

/** How often `?checkout=confirming` asks for the status. */
export const POLL_INTERVAL_MS = 3000;
/** How long it keeps asking before saying the payment is still being confirmed. */
export const POLL_TIMEOUT_MS = 120_000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The `?checkout=` states the page has a message for. */
type CheckoutState = 'cancelled' | 'confirming' | 'failed' | 'unavailable' | 'signin';

const CHECKOUT_STATES: readonly CheckoutState[] = ['cancelled', 'confirming', 'failed', 'unavailable', 'signin'];

export interface SubscribeOptions {
  readonly fetchFn?: BillingFetch;
  readonly navigate?: (url: string) => void;
  /** The page's query string, for example `?checkout=cancelled` or `?plan=yearly`. */
  readonly search?: string;
  readonly language?: string;
  readonly origin?: string;
  readonly root?: ParentNode;
}

interface Settings {
  readonly fetchFn: BillingFetch;
  readonly navigate: (url: string) => void;
  readonly language: string;
  readonly origin: string;
}

interface Elements {
  readonly notice: HTMLElement;
  readonly form: HTMLFormElement;
  readonly emailField: HTMLElement;
  readonly email: HTMLInputElement;
  readonly emailError: HTMLElement;
  readonly button: HTMLButtonElement;
  readonly plans: readonly HTMLInputElement[];
}

/** What the form does when submitted: ask for a sign-in link, or start checkout. */
type Mode = 'sign_in' | 'checkout';

function findElements(root: ParentNode): Elements | null {
  const notice = root.querySelector<HTMLElement>('[data-rm-billing-notice]');
  const form = root.querySelector<HTMLFormElement>('[data-rm-billing-form]');
  const emailField = root.querySelector<HTMLElement>('[data-rm-billing-email-field]');
  const email = root.querySelector<HTMLInputElement>('input[name="email"]');
  const emailError = root.querySelector<HTMLElement>('[data-rm-billing-email-error]');
  const button = root.querySelector<HTMLButtonElement>('[data-rm-billing-continue]');
  if (!notice || !form || !emailField || !email || !emailError || !button) return null;
  const plans = [...root.querySelectorAll<HTMLInputElement>('input[name="plan"]')];
  return { notice, form, emailField, email, emailError, button, plans };
}

function readCheckoutState(params: URLSearchParams): CheckoutState | null {
  const value = params.get('checkout');
  return CHECKOUT_STATES.find((state) => state === value) ?? null;
}

function readPlan(params: URLSearchParams): PlanId | null {
  const value = params.get('plan');
  return value === 'monthly' || value === 'yearly' ? value : null;
}

function chosenPlan(els: Elements): PlanId {
  return els.plans.find((input) => input.checked)?.value === 'yearly' ? 'yearly' : 'monthly';
}

function setFormDisabled(els: Elements, disabled: boolean): void {
  els.button.disabled = disabled;
  els.email.disabled = disabled;
  for (const plan of els.plans) plan.disabled = disabled;
}

/** Set the button's text, keeping its `data-i18n` key in step for a later re-translation. */
function setButtonText(els: Elements, key: string): void {
  els.button.setAttribute('data-i18n', key);
  els.button.textContent = t(key);
}

function idleKey(mode: Mode): string {
  return mode === 'sign_in' ? 'billing.form.sendLink' : 'billing.form.continue';
}

function setMode(els: Elements, mode: Mode): void {
  els.emailField.hidden = mode === 'checkout';
  setButtonText(els, idleKey(mode));
}

function setBusy(els: Elements, mode: Mode, busy: boolean): void {
  els.button.disabled = busy;
  setButtonText(els, busy ? (mode === 'sign_in' ? 'billing.form.sendingLink' : 'billing.form.busy') : idleKey(mode));
  if (busy) els.button.setAttribute('aria-busy', 'true');
  else els.button.removeAttribute('aria-busy');
}

function showEmailError(els: Elements): void {
  els.email.setAttribute('aria-invalid', 'true');
  els.emailError.textContent = t('billing.form.invalidEmail');
  els.emailError.hidden = false;
  els.email.focus();
}

function clearEmailError(els: Elements): void {
  els.email.removeAttribute('aria-invalid');
  els.emailError.textContent = '';
  els.emailError.hidden = true;
}

function showUnavailable(els: Elements): void {
  showNotice(els.notice, 'error', t('billing.notice.unavailable'));
}

function showAlreadyActive(els: Elements): void {
  showNotice(els.notice, 'info', t('billing.notice.alreadyActive'), { href: MEMBERS_PATH, labelKey: 'billing.links.members' });
}

function showCheckoutState(els: Elements, state: CheckoutState): void {
  switch (state) {
    case 'cancelled':
      showNotice(els.notice, 'info', t('billing.notice.cancelled'));
      break;
    case 'failed':
      showNotice(els.notice, 'error', t('billing.notice.failed'));
      break;
    case 'unavailable':
      showUnavailable(els);
      break;
    case 'signin':
      showNotice(els.notice, 'info', t('billing.notice.signin'));
      break;
    case 'confirming':
      showNotice(els.notice, 'info', t('billing.notice.confirming'));
      break;
  }
}

/** Ask for the status every {@link POLL_INTERVAL_MS} until active or {@link POLL_TIMEOUT_MS} has passed. */
function pollUntilActive(els: Elements, fetchFn: BillingFetch, navigate: (url: string) => void): void {
  const maxPolls = Math.floor(POLL_TIMEOUT_MS / POLL_INTERVAL_MS);
  let polls = 0;
  const tick = async (): Promise<void> => {
    if (polls >= maxPolls) {
      showNotice(els.notice, 'info', t('billing.notice.stillConfirming'), { href: `${SUBSCRIBE_PATH}?checkout=confirming`, labelKey: 'billing.links.reload' });
      return;
    }
    polls += 1;
    const status = await fetchStatus(fetchFn);
    if (status.kind === 'signed_in' && status.active) {
      navigate(MEMBERS_PATH);
      return;
    }
    setTimeout(() => void tick(), POLL_INTERVAL_MS);
  };
  setTimeout(() => void tick(), POLL_INTERVAL_MS);
}

/** Signed out: email a sign-in link that comes back to this page with the chosen plan. */
async function sendSignInLink(els: Elements, settings: Settings): Promise<void> {
  const email = els.email.value.trim();
  if (!EMAIL_RE.test(email)) {
    showEmailError(els);
    return;
  }
  clearEmailError(els);
  setBusy(els, 'sign_in', true);
  const result = await requestSignInLink(settings.fetchFn, email, `${SUBSCRIBE_PATH}?plan=${chosenPlan(els)}`);
  setBusy(els, 'sign_in', false);
  if (result === 'sent') showNotice(els.notice, 'info', t('billing.notice.checkEmail'));
  else if (result === 'invalid_email') showEmailError(els);
  else showUnavailable(els);
}

/**
 * Signed in: post the plan and go to Stripe Checkout. Returns the mode the
 * form is in afterwards (a 401 means the session ended, so sign in again).
 */
async function startCheckout(els: Elements, settings: Settings): Promise<Mode> {
  setBusy(els, 'checkout', true);
  const result = await postForRedirect(settings.fetchFn, CHECKOUT_ENDPOINT, { plan: chosenPlan(els) });
  if (result.ok && isAllowedRedirect(result.url, settings.origin)) {
    settings.navigate(result.url);
    return 'checkout';
  }
  setBusy(els, 'checkout', false);
  if (result.ok) {
    logger.warn('billing: refused a checkout address that is not Stripe or this site');
    showUnavailable(els);
  } else if (result.status === 401) {
    setMode(els, 'sign_in');
    showCheckoutState(els, 'signin');
    return 'sign_in';
  } else if (result.status === 409) {
    showAlreadyActive(els);
  } else {
    showUnavailable(els);
  }
  return 'checkout';
}

/** Show what the status and the `?checkout=` state call for; returns whether checkout may start now. */
function showInitialState(els: Elements, status: Exclude<StatusView, { kind: 'unavailable' }>, state: CheckoutState | null, settings: Settings): boolean {
  const signedIn = status.kind === 'signed_in';
  const waiting = state === 'confirming' || (state === 'signin' && signedIn);
  if (waiting) {
    if (signedIn && status.active) {
      settings.navigate(MEMBERS_PATH);
      return false;
    }
    showCheckoutState(els, 'confirming');
    pollUntilActive(els, settings.fetchFn, settings.navigate);
    return false;
  }
  if (signedIn && status.active) {
    showAlreadyActive(els);
    return false;
  }
  if (state) showCheckoutState(els, state);
  return signedIn && state === null;
}

/** Set up the Subscribe page. Does nothing when its form is not on the page. */
export async function initSubscribe(options: SubscribeOptions = {}): Promise<void> {
  const root = options.root ?? document;
  const els = findElements(root);
  if (!els) return;
  const settings: Settings = {
    fetchFn: options.fetchFn ?? defaultFetch,
    navigate: options.navigate ?? defaultNavigate,
    language: options.language ?? currentLanguage(),
    origin: options.origin ?? window.location.origin,
  };
  renderPrices(root, settings.language);
  hideNotice(els.notice);

  const params = new URLSearchParams(options.search ?? window.location.search);
  const state = readCheckoutState(params);
  const plan = readPlan(params);
  if (plan) for (const input of els.plans) input.checked = input.value === plan;

  const status = await fetchStatus(settings.fetchFn);
  if (status.kind === 'unavailable') {
    showUnavailable(els);
    setFormDisabled(els, true);
    if (state === 'confirming') pollUntilActive(els, settings.fetchFn, settings.navigate);
    return;
  }
  let mode: Mode = status.kind === 'signed_in' ? 'checkout' : 'sign_in';
  setMode(els, mode);
  const mayStart = showInitialState(els, status, state, settings);

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (mode === 'sign_in') void sendSignInLink(els, settings);
    else void startCheckout(els, settings).then((next) => { mode = next; });
  });

  // Back from the sign-in link (`returnTo=/subscribe/?plan=…`): go straight on to payment.
  if (mayStart && plan) mode = await startCheckout(els, settings);
}

/** Entry point for the lazy loader in `src/browser/main.ts`. */
export async function init(): Promise<void> {
  await initSubscribe();
}
