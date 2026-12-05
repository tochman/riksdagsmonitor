/**
 * @file tests/billing/subscribe.test.ts
 * @description The Subscribe page (unit U6): the generated markup with the
 * free and subscriber comparison and both prices (AC8.1.1); signed out, the
 * sign-in link request that comes back with the plan (Step 18a); signed in,
 * Continue posting only the chosen plan and going to the payment page
 * (AC8.1.2), and `?plan=` starting it at once; the `?checkout=` messages
 * with a next step (AC8.2.3, AC8.8.1), polling while the payment is
 * confirmed (AC8.3.3), sign-up temporarily unavailable (AC8.9.2), an
 * already active account (AC8.8.1), and the `billing.*`
 * texts in all 14 languages (AC8.8.2). `fetch` and navigation are stubs;
 * polling runs on fake timers.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../src/browser/i18n/index.js';
import { SUPPORTED_LANGUAGES } from '../../src/browser/i18n/languages.js';
import en from '../../src/browser/i18n/locales/en.json';
import { POLL_INTERVAL_MS, POLL_TIMEOUT_MS, initSubscribe } from '../../src/browser/billing/subscribe.js';
import type { BillingFetch } from '../../src/browser/billing/api.js';
import { renderSubscribeBody, renderSubscribePage } from '../../scripts/generate-content-pages/subscribe.js';

interface Reply {
  status: number;
  body: unknown;
}

/** A fetch stub answering by endpoint; each endpoint's replies are used in turn, the last one repeating. */
function stubFetch(replies: Record<string, Reply[]>) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetchFn = vi.fn<BillingFetch>(async (url, init) => {
    calls.push({ url, init });
    const queue = replies[url];
    if (!queue || queue.length === 0) throw new TypeError(`no stub for ${url}`);
    const reply = queue.length > 1 ? queue.shift()! : queue[0];
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'Content-Type': 'application/json' } });
  });
  return { fetchFn, calls };
}

const SIGNED_OUT: Reply = { status: 200, body: { available: true, signedIn: false } };
const UNAVAILABLE: Reply = { status: 503, body: { available: false } };

function signedIn(overrides: Record<string, unknown> = {}): Reply {
  return {
    status: 200,
    body: {
      available: true,
      signedIn: true,
      plan: 'monthly',
      status: 'incomplete',
      active: false,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      message: null,
      ...overrides,
    },
  };
}

function notice(): HTMLElement {
  return document.querySelector<HTMLElement>('[data-rm-billing-notice]')!;
}

function continueButton(): HTMLButtonElement {
  return document.querySelector<HTMLButtonElement>('[data-rm-billing-continue]')!;
}

async function start(search: string, replies: Record<string, Reply[]>) {
  const stub = stubFetch(replies);
  const navigate = vi.fn<(url: string) => void>();
  await initSubscribe({ fetchFn: stub.fetchFn, navigate, search, language: 'en', origin: 'https://riksdagsmonitor.com' });
  return { ...stub, navigate };
}

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  document.body.innerHTML = renderSubscribeBody();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Subscribe page markup', () => {
  it('compares free and subscriber features and shows both plans with their prices (AC8.1.1)', async () => {
    const table = document.querySelector('table')!;
    expect(table.querySelectorAll('thead th')).toHaveLength(3);
    expect(table.querySelectorAll('tbody tr').length).toBeGreaterThanOrEqual(6);
    const plans = [...document.querySelectorAll<HTMLInputElement>('input[name="plan"]')].map((input) => input.value);
    expect(plans).toEqual(['monthly', 'yearly']);
    await start('', { '/api/subscription-status': [SIGNED_OUT] });
    const prices = [...document.querySelectorAll('[data-rm-billing-price]')].map((el) => el.textContent);
    expect(prices).toEqual(['€9 a month', '€90 a year']);
    const page = renderSubscribePage();
    expect(page).toContain('<script type="module" src="/src/browser/main.ts"></script>');
    expect(page).not.toContain('i18n-entry');
    expect(page).toContain('data-rm-i18n-head');
    expect(page).not.toMatch(/\sstyle="/);
  });
});

describe('Subscribe page behaviour', () => {
  it('signed out: the email form asks for a sign-in link that comes back to the chosen plan, then says to check the email', async () => {
    const { calls, navigate } = await start('', {
      '/api/subscription-status': [SIGNED_OUT],
      '/api/auth-sign-in': [{ status: 202, body: { status: 'sent' } }],
    });
    expect(document.querySelector<HTMLElement>('[data-rm-billing-email-field]')!.hidden).toBe(false);
    expect(continueButton().textContent).toBe(en.billing.form.sendLink);
    document.querySelector<HTMLInputElement>('input[value="yearly"]')!.checked = true;
    document.querySelector<HTMLInputElement>('input[name="email"]')!.value = 'reader@example.org';
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(notice().textContent).toContain(en.billing.notice.checkEmail));
    const post = calls.find((call) => call.url === '/api/auth-sign-in')!;
    expect(post.init?.method).toBe('POST');
    expect(post.init?.credentials).toBe('include');
    expect(JSON.parse(String(post.init?.body))).toEqual({ email: 'reader@example.org', returnTo: '/subscribe/?plan=yearly' });
    expect(calls.some((call) => call.url === '/api/billing-checkout')).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('signed out: checks the email before asking for a link, and a refused or failed request says so', async () => {
    const { calls } = await start('', {
      '/api/subscription-status': [SIGNED_OUT],
      '/api/auth-sign-in': [{ status: 400, body: { error: 'invalid_email' } }, { status: 503, body: { error: 'signin_unavailable' } }],
    });
    const form = document.querySelector('form')!;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    const email = document.querySelector<HTMLInputElement>('input[name="email"]')!;
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(document.querySelector('[data-rm-billing-email-error]')!.textContent).toBe(en.billing.form.invalidEmail);
    expect(calls.some((call) => call.url === '/api/auth-sign-in')).toBe(false);

    email.value = 'reader@example.org';
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(email.getAttribute('aria-invalid')).toBe('true'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(notice().textContent).toContain(en.billing.notice.unavailable));
    expect(continueButton().disabled).toBe(false);
  });

  it('signed in: Continue posts only the plan and goes to the payment page (AC8.1.2)', async () => {
    const { calls, navigate } = await start('', {
      '/api/subscription-status': [signedIn({ plan: null, status: null })],
      '/api/billing-checkout': [{ status: 200, body: { url: 'https://checkout.stripe.com/c/pay/cs_test_1' } }],
    });
    expect(document.querySelector<HTMLElement>('[data-rm-billing-email-field]')!.hidden).toBe(true);
    expect(continueButton().textContent).toBe(en.billing.form.continue);
    document.querySelector<HTMLInputElement>('input[value="yearly"]')!.checked = true;
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_test_1'));
    const post = calls.find((call) => call.url === '/api/billing-checkout')!;
    expect(post.init?.credentials).toBe('include');
    expect(JSON.parse(String(post.init?.body))).toEqual({ plan: 'yearly' });
  });

  it('back from the sign-in link with ?plan=, starts checkout for that plan', async () => {
    const { calls, navigate } = await start('?plan=yearly', {
      '/api/subscription-status': [signedIn({ plan: null, status: null })],
      '/api/billing-checkout': [{ status: 200, body: { url: 'https://checkout.stripe.com/c/pay/cs_test_2' } }],
    });
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_test_2'));
    expect(document.querySelector<HTMLInputElement>('input[value="yearly"]')!.checked).toBe(true);
    expect(JSON.parse(String(calls.find((call) => call.url === '/api/billing-checkout')!.init?.body))).toEqual({ plan: 'yearly' });
  });

  it('?plan= does nothing when signed out, unknown, or already subscribed', async () => {
    for (const [search, status] of [['?plan=yearly', SIGNED_OUT], ['?plan=weekly', signedIn()], ['?plan=monthly', signedIn({ status: 'active', active: true })]] as const) {
      document.body.innerHTML = renderSubscribeBody();
      const { calls } = await start(search, { '/api/subscription-status': [status] });
      await Promise.resolve();
      expect(calls.some((call) => call.url === '/api/billing-checkout')).toBe(false);
    }
  });

  it('never follows an address that is not Stripe or this site', async () => {
    const { navigate } = await start('', {
      '/api/subscription-status': [signedIn({ plan: null, status: null })],
      '/api/billing-checkout': [{ status: 200, body: { url: 'javascript:alert(1)' } }],
    });
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(notice().textContent).toContain(en.billing.notice.unavailable));
    expect(navigate).not.toHaveBeenCalled();
  });

  it('a checkout answered 401 (session ended) brings back the email form and asks to sign in', async () => {
    await start('', {
      '/api/subscription-status': [signedIn({ plan: null, status: null })],
      '/api/billing-checkout': [{ status: 401, body: { error: 'session_expired' } }],
    });
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(notice().textContent).toContain(en.billing.notice.signin));
    expect(document.querySelector<HTMLElement>('[data-rm-billing-email-field]')!.hidden).toBe(false);
    expect(continueButton().textContent).toBe(en.billing.form.sendLink);
  });

  it.each([
    ['cancelled', en.billing.notice.cancelled],
    ['failed', en.billing.notice.failed],
    ['signin', en.billing.notice.signin],
  ])('?checkout=%s shows its message with a next step (AC8.2.3, AC8.8.1)', async (state, message) => {
    await start(`?checkout=${state}`, { '/api/subscription-status': [SIGNED_OUT] });
    expect(notice().hidden).toBe(false);
    expect(notice().textContent).toContain(message);
    expect(continueButton().disabled).toBe(false);
  });

  it('?checkout=signin once signed in waits for the payment like confirming', async () => {
    vi.useFakeTimers();
    const { navigate } = await start('?checkout=signin', {
      '/api/subscription-status': [signedIn(), signedIn({ status: 'active', active: true })],
    });
    expect(notice().textContent).toContain(en.billing.notice.confirming);
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    expect(navigate).toHaveBeenCalledWith('/members/');
  });

  it('?checkout=confirming polls every 3 s and opens the members\' area once active (AC8.3.3)', async () => {
    vi.useFakeTimers();
    const { calls, navigate } = await start('?checkout=confirming', {
      '/api/subscription-status': [signedIn(), signedIn(), signedIn({ status: 'active', active: true, currentPeriodEnd: '2027-01-05T12:00:00.000Z' })],
    });
    expect(notice().textContent).toContain(en.billing.notice.confirming);
    expect(POLL_INTERVAL_MS).toBe(3000);
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    expect(navigate).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    expect(navigate).toHaveBeenCalledWith('/members/');
    expect(calls.filter((call) => call.url === '/api/subscription-status')).toHaveLength(3);
  });

  it('?checkout=confirming stops after 2 minutes and says the payment is still being confirmed', async () => {
    vi.useFakeTimers();
    const { calls, navigate } = await start('?checkout=confirming', { '/api/subscription-status': [signedIn()] });
    expect(POLL_TIMEOUT_MS).toBe(120_000);
    await vi.advanceTimersByTimeAsync(POLL_TIMEOUT_MS + POLL_INTERVAL_MS);
    expect(notice().textContent).toContain(en.billing.notice.stillConfirming);
    const polls = calls.length;
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 5);
    expect(calls.length).toBe(polls);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('a status 503 or no answer says sign-up is temporarily unavailable and disables the form (AC8.9.2)', async () => {
    await start('', { '/api/subscription-status': [UNAVAILABLE] });
    expect(notice().textContent).toContain(en.billing.notice.unavailable);
    expect(continueButton().disabled).toBe(true);
    expect(document.querySelector<HTMLInputElement>('input[name="email"]')!.disabled).toBe(true);

    document.body.innerHTML = renderSubscribeBody();
    await start('', {});
    expect(notice().textContent).toContain(en.billing.notice.unavailable);
    expect(continueButton().disabled).toBe(true);
  });

  it('409 says the signed-in account already has a subscription, pointing to the members\' area (AC8.8.1)', async () => {
    await start('', {
      '/api/subscription-status': [signedIn({ plan: null, status: null })],
      '/api/billing-checkout': [{ status: 409, body: { error: 'already_subscribed' } }],
    });
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(notice().textContent).toContain(en.billing.notice.alreadyActive));
    expect(notice().querySelector('a')!.getAttribute('href')).toBe('/members/');
    expect(continueButton().disabled).toBe(false);
  });

  it('signed in: hides the email field, and an active subscriber is pointed to the members\' area', async () => {
    const { calls } = await start('', {
      '/api/subscription-status': [signedIn({ status: 'active', active: true })],
      '/api/billing-checkout': [{ status: 409, body: { error: 'already_subscribed' } }],
    });
    expect(document.querySelector<HTMLElement>('[data-rm-billing-email-field]')!.hidden).toBe(true);
    expect(notice().textContent).toContain(en.billing.notice.alreadyActive);
    expect(notice().querySelector('a')!.getAttribute('href')).toBe('/members/');
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(calls.some((call) => call.url === '/api/billing-checkout')).toBe(true));
    const post = calls.find((call) => call.url === '/api/billing-checkout')!;
    expect(JSON.parse(String(post.init?.body))).toEqual({ plan: 'monthly' });
  });
});

describe('billing texts in 14 languages (AC8.8.2)', () => {
  type Tree = { [key: string]: string | Tree };

  function flatten(tree: Tree, prefix = ''): Map<string, string> {
    const out = new Map<string, string>();
    for (const [key, value] of Object.entries(tree)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (typeof value === 'string') out.set(path, value);
      else for (const [k, v] of flatten(value, path)) out.set(k, v);
    }
    return out;
  }

  function billingOf(lang: string): Map<string, string> {
    const file = resolve(process.cwd(), `src/browser/i18n/locales/${lang}.json`);
    const locale = JSON.parse(readFileSync(file, 'utf8')) as { billing?: Tree };
    return flatten(locale.billing ?? {});
  }

  it('every language has exactly the English billing keys, each non-empty with the same placeholders', () => {
    const english = billingOf('en');
    expect(english.size).toBeGreaterThan(20);
    for (const lang of SUPPORTED_LANGUAGES) {
      const texts = billingOf(lang);
      expect([...texts.keys()].sort(), lang).toEqual([...english.keys()].sort());
      for (const [key, text] of texts) {
        expect(text.trim(), `${lang} ${key}`).not.toBe('');
        const placeholders = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort();
        expect(placeholders(text), `${lang} ${key}`).toEqual(placeholders(english.get(key)!));
      }
    }
  });
});
