/**
 * @file tests/billing/account.test.ts
 * @description The plan section of the account page (unit U6): the plan and
 * renewal date (AC8.7.1), the "ends on" date and message when cancelling
 * (AC8.7.3), the payment-failed and ended messages (AC8.8.1), "Change or
 * cancel plan" opening the Customer Portal (AC8.7.2), and a signed-out or
 * unreachable state. `fetch` and navigation are stubs.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import { initAccount } from '../../src/browser/billing/account.js';
import type { BillingFetch } from '../../src/browser/billing/api.js';
import { renderAccountBody, renderAccountPage } from '../../scripts/generate-content-pages/account.js';

interface Reply {
  status: number;
  body: unknown;
}

function stubFetch(replies: Record<string, Reply>) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetchFn = vi.fn<BillingFetch>(async (url, init) => {
    calls.push({ url, init });
    const reply = replies[url];
    if (!reply) throw new TypeError(`no stub for ${url}`);
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'Content-Type': 'application/json' } });
  });
  return { fetchFn, calls };
}

function status(overrides: Record<string, unknown> = {}): Reply {
  return {
    status: 200,
    body: {
      available: true,
      signedIn: true,
      plan: 'monthly',
      status: 'active',
      active: true,
      currentPeriodEnd: '2027-01-05T12:00:00.000Z',
      cancelAtPeriodEnd: false,
      message: null,
      ...overrides,
    },
  };
}

async function start(replies: Record<string, Reply>) {
  const stub = stubFetch(replies);
  const navigate = vi.fn<(url: string) => void>();
  await initAccount({ fetchFn: stub.fetchFn, navigate, language: 'en', origin: 'https://riksdagsmonitor.com' });
  return { ...stub, navigate };
}

function text(selector: string): string {
  return document.querySelector(selector)?.textContent?.trim() ?? '';
}

function notice(): HTMLElement {
  return document.querySelector<HTMLElement>('[data-rm-billing-notice]')!;
}

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  document.body.innerHTML = renderAccountBody();
});

describe('account page: plan section', () => {
  it('shows the plan and its renewal date (AC8.7.1)', async () => {
    await start({ '/api/subscription-status': status() });
    expect(text('[data-rm-billing-plan-name]')).toBe(en.billing.plans.monthly);
    expect(text('[data-rm-billing-date-label]')).toBe(en.billing.account.renewsOn);
    expect(text('[data-rm-billing-date]')).toBe('January 5, 2027');
    expect(document.querySelector<HTMLElement>('[data-rm-billing-loading]')!.hidden).toBe(true);
    expect(notice().hidden).toBe(true);
    expect(renderAccountPage()).toContain('<meta name="robots" content="noindex, nofollow">');
  });

  it('when cancelling, shows the "ends on" date and that access lasts until then (AC8.7.3)', async () => {
    await start({ '/api/subscription-status': status({ plan: 'yearly', cancelAtPeriodEnd: true, message: 'cancels_on' }) });
    expect(text('[data-rm-billing-plan-name]')).toBe(en.billing.plans.yearly);
    expect(text('[data-rm-billing-date-label]')).toBe(en.billing.account.endsOn);
    expect(notice().textContent).toContain(en.billing.notice.cancelsOn.replace('{{date}}', 'January 5, 2027'));
  });

  it('names a failed payment and an ended subscription, each with a next step (AC8.8.1)', async () => {
    await start({ '/api/subscription-status': status({ status: 'past_due', message: 'payment_failed' }) });
    expect(notice().textContent).toContain(en.billing.notice.paymentFailed);

    document.body.innerHTML = renderAccountBody();
    await start({ '/api/subscription-status': status({ status: 'canceled', active: false, message: 'subscription_ended' }) });
    expect(notice().textContent).toContain(en.billing.notice.subscriptionEnded);
    expect(notice().querySelector('a')!.getAttribute('href')).toBe('/subscribe/');
    expect(text('[data-rm-billing-date-label]')).toBe(en.billing.account.endedOn);
  });

  it('"Change or cancel plan" goes to the Customer Portal (AC8.7.2)', async () => {
    const { calls, navigate } = await start({
      '/api/subscription-status': status(),
      '/api/billing-portal': { status: 200, body: { url: 'https://billing.stripe.com/p/session/test_1' } },
    });
    const button = document.querySelector<HTMLButtonElement>('[data-rm-billing-portal]')!;
    expect(button.hidden).toBe(false);
    expect(button.textContent).toBe(en.billing.account.manage);
    button.click();
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('https://billing.stripe.com/p/session/test_1'));
    const post = calls.find((call) => call.url === '/api/billing-portal')!;
    expect(post.init?.method).toBe('POST');
    expect(post.init?.credentials).toBe('include');
  });

  it('signed out: asks the person to sign in, and shows no plan', async () => {
    await start({ '/api/subscription-status': { status: 200, body: { available: true, signedIn: false } } });
    expect(notice().textContent).toContain(en.billing.account.signedOut);
    expect(notice().querySelector('a')!.getAttribute('href')).toBe('/sign-in/?returnTo=%2Faccount%2F');
    expect(document.querySelector<HTMLElement>('[data-rm-billing-plan-details]')!.hidden).toBe(true);
    expect(document.querySelector<HTMLElement>('[data-rm-billing-portal]')!.hidden).toBe(true);
  });

  it('without a subscription, links to the plans; when the service is down, says so', async () => {
    await start({ '/api/subscription-status': status({ plan: null, status: null, active: false, currentPeriodEnd: null }) });
    expect(notice().textContent).toContain(en.billing.account.noPlan);
    expect(notice().querySelector('a')!.getAttribute('href')).toBe('/subscribe/');

    document.body.innerHTML = renderAccountBody();
    await start({ '/api/subscription-status': { status: 503, body: { available: false } } });
    expect(notice().textContent).toContain(en.billing.account.unavailable);
    expect(document.querySelector<HTMLElement>('[data-rm-billing-loading]')!.hidden).toBe(true);
  });
});
