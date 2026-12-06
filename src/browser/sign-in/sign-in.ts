/**
 * @module SignIn
 * @description The sign-in page, `/sign-in/` (unit U8; U6 and the members'
 * pages link to it). The reader enters an email address; the form posts it
 * to U1's `/api/auth-sign-in` with a `returnTo` path, and then says to check
 * the email. U1 checks `returnTo` on the server; this page checks it too
 * ({@link safeReturnTo}, the same rule as U1's `safeReturnPath`), so only a
 * path on this site is ever sent, and anything else comes back to the
 * members' area.
 *
 * U1's callback sends the reader back here with `?error=link_expired` or
 * `?error=signin_unavailable`; the page names each.
 *
 * Loaded lazily by `src/browser/main.ts` into `#sign-in`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { t } from '../i18n/index.js';
import { MEMBERS_PATH, defaultFetch, hideNotice, requestSignInLink, showNotice, type BillingFetch } from '../billing/api.js';

export interface SignInOptions {
  readonly fetchFn?: BillingFetch;
  /** The page's query string; defaults to `window.location.search`. */
  readonly search?: string;
  readonly root?: ParentNode;
}

const BASE = 'https://return.invalid';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/** A path on this site to come back to after signing in; the members' area otherwise. */
export function safeReturnTo(raw: string | null | undefined): string {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return MEMBERS_PATH;
  if (raw.includes('\\') || hasControlCharacter(raw)) return MEMBERS_PATH;
  try {
    const url = new URL(raw, BASE);
    if (url.origin !== BASE) return MEMBERS_PATH;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return MEMBERS_PATH;
  }
}

const CALLBACK_ERRORS: Readonly<Record<string, string>> = {
  link_expired: 'signIn.errors.linkExpired',
  signin_unavailable: 'signIn.errors.unavailable',
};

interface Elements {
  readonly form: HTMLFormElement;
  readonly input: HTMLInputElement;
  readonly error: HTMLElement;
  readonly notice: HTMLElement;
  readonly submit: HTMLButtonElement;
}

function findElements(root: ParentNode): Elements | null {
  const form = root.querySelector<HTMLFormElement>('[data-rm-signin-form]');
  const input = root.querySelector<HTMLInputElement>('#signin-email');
  const error = root.querySelector<HTMLElement>('[data-rm-signin-error]');
  const notice = root.querySelector<HTMLElement>('[data-rm-signin-notice]');
  const submit = root.querySelector<HTMLButtonElement>('[data-rm-signin-submit]');
  return form && input && error && notice && submit ? { form, input, error, notice, submit } : null;
}

function setInvalid(els: Elements, invalid: boolean): void {
  if (invalid) {
    els.input.setAttribute('aria-invalid', 'true');
    els.error.textContent = t('signIn.invalidEmail');
    els.error.hidden = false;
    els.input.focus();
  } else {
    els.input.removeAttribute('aria-invalid');
    els.error.textContent = '';
    els.error.hidden = true;
  }
}

async function send(els: Elements, fetchFn: BillingFetch, returnTo: string): Promise<void> {
  const email = els.input.value.trim();
  if (!EMAIL.test(email)) {
    setInvalid(els, true);
    return;
  }
  setInvalid(els, false);
  hideNotice(els.notice);
  els.submit.disabled = true;
  els.submit.setAttribute('aria-busy', 'true');
  const result = await requestSignInLink(fetchFn, email, returnTo);
  els.submit.disabled = false;
  els.submit.removeAttribute('aria-busy');
  if (result === 'sent') {
    els.form.hidden = true;
    showNotice(els.notice, 'info', t('signIn.sent'));
    return;
  }
  if (result === 'invalid_email') {
    setInvalid(els, true);
    return;
  }
  showNotice(els.notice, 'error', t('signIn.unavailable'));
}

/** Set up the sign-in page. Does nothing when it is not on the page. */
export function initSignIn(options: SignInOptions = {}): void {
  const els = findElements(options.root ?? document);
  if (!els) return;
  const params = new URLSearchParams(options.search ?? window.location.search);
  const returnTo = safeReturnTo(params.get('returnTo'));
  const fetchFn = options.fetchFn ?? defaultFetch;
  const errorKey = CALLBACK_ERRORS[params.get('error') ?? ''];
  if (errorKey) showNotice(els.notice, 'error', t(errorKey));
  else hideNotice(els.notice);
  setInvalid(els, false);
  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    void send(els, fetchFn, returnTo);
  });
}

/** Entry point for the lazy loader in `src/browser/main.ts`. */
export async function init(): Promise<void> {
  initSignIn();
}
