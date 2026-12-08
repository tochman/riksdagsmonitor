/**
 * @file tests/public-pages/dashboard-gate.test.ts
 * @description The subscriber gate on a dashboard page (US-0405 U6, US1.8,
 * ADR-002, ADR-006, interaction spec "Subscriber gate on a dashboard"),
 * on the fixture pages with an injected access function: the checking
 * line, mounting only for subscribers, the "For subscribers", "subscription
 * ended" and "unavailable" notices, free dashboards left alone, the page's
 * name, summary and "what you get" in the HTML for everyone, and focus on
 * the heading after coming back from sign-in.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { signInHref, type BillingFetch } from '../../src/browser/billing/api.js';
import { GATE_RETURN_QUERY, initDashboardGate } from '../../src/browser/dashboards/gate.js';
import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import { ACCESS_CACHE_KEY, type AccessResult } from '../../src/browser/members/access.js';
import { fixturePath, memoryStorage } from './fixtures.js';

const PAGE_PATH = '/dashboards/parties.html';

function fixtureHtml(name: string): string {
  return readFileSync(fixturePath('gate', name), 'utf8');
}

function load(name: string): void {
  const parsed = new DOMParser().parseFromString(fixtureHtml(name), 'text/html');
  document.body.innerHTML = parsed.body.innerHTML;
}

function el<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`fixture has no ${selector}`);
  return found;
}

const status = (): HTMLElement => el('[data-rm-gate-status]');
const notice = (): HTMLElement => el('[data-rm-gate-notice]');
const signIn = (): HTMLElement => el('[data-rm-gate-sign-in]');
const free = (): HTMLElement => el('[data-rm-gate-free]');
const dashboard = (): HTMLElement => el('[data-rm-gate-dashboard]');

function run(result: AccessResult, search = '') {
  const access = vi.fn(async () => result);
  const mount = vi.fn((_container: HTMLElement) => undefined);
  const done = initDashboardGate(document, { access, mount, language: 'en', location: { pathname: PAGE_PATH, search } });
  return { access, mount, done };
}

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  load('subscriber-dashboard.html');
});

describe('dashboard gate states (US1.8, ADR-002)', () => {
  it('while checking, says so in a status line and keeps the dashboard empty and hidden', async () => {
    let release: (result: AccessResult) => void = () => undefined;
    const pending = new Promise<AccessResult>((resolve) => {
      release = resolve;
    });
    const mount = vi.fn();
    const done = initDashboardGate(document, { access: () => pending, mount, language: 'en', location: { pathname: PAGE_PATH, search: '' } });
    expect(status().hidden).toBe(false);
    expect(status().getAttribute('role')).toBe('status');
    expect(status().textContent).toBe('Checking your subscription…');
    expect(dashboard().hidden).toBe(true);
    expect(dashboard().childElementCount).toBe(0);
    expect(mount).not.toHaveBeenCalled();
    release('signed-out');
    await done;
    expect(status().hidden).toBe(true);
  });

  it('subscribed: mounts the dashboard once and shows no notice', async () => {
    const { mount, done } = run('subscribed');
    expect(await done).toBe('subscribed');
    expect(mount).toHaveBeenCalledTimes(1);
    expect(mount).toHaveBeenCalledWith(dashboard());
    expect(dashboard().hidden).toBe(false);
    expect(notice().hidden).toBe(true);
    expect(notice().childElementCount).toBe(0);
    expect(signIn().hidden).toBe(true);
    expect(free().hidden).toBe(true);
    expect(el('[data-rm-gate]').getAttribute('data-rm-gate-state')).toBe('subscribed');
  });

  it.each(['signed-out', 'no-subscription'] as const)('%s: the "For subscribers" notice with Subscribe and Sign in, then the free dashboards', async (result) => {
    const { mount, done } = run(result);
    expect(await done).toBe('for-subscribers');
    expect(mount).not.toHaveBeenCalled();
    expect(dashboard().hidden).toBe(true);
    expect(notice().hidden).toBe(false);
    expect(notice().getAttribute('role')).toBe('status');
    expect(notice().getAttribute('data-rm-tone')).toBe('info');
    expect(notice().textContent).toContain(en.dashboardGate.title);
    expect(notice().textContent).toContain(en.dashboardGate.sentence);
    const subscribe = el<HTMLAnchorElement>('[data-testid="dashboard-gate-subscribe-link"]');
    expect(notice().contains(subscribe)).toBe(true);
    expect(subscribe.getAttribute('href')).toBe('/subscribe/');
    expect(subscribe.classList.contains('rm-button')).toBe(true);
    const signInLink = el<HTMLAnchorElement>('[data-testid="dashboard-gate-sign-in-link"]');
    expect(signIn().hidden).toBe(false);
    expect(signInLink.textContent).toBe(en.dashboardGate.signIn);
    expect(signInLink.getAttribute('href')).toBe(signInHref(`${PAGE_PATH}?${GATE_RETURN_QUERY}`));
    expect(free().hidden).toBe(false);
    const freeLinks = [...free().querySelectorAll<HTMLAnchorElement>('a[data-testid="dashboard-gate-free-link"]')];
    expect(freeLinks.map((a) => a.getAttribute('href'))).toEqual([
      '/dashboards/attendance.html',
      '/dashboards/close-votes.html',
      '/dashboards/government-alignment.html',
      '/dashboards/committee-workload.html',
    ]);
    expect(freeLinks.map((a) => a.textContent)).toEqual(['Attendance', 'Close votes', 'Government alignment', 'Committee workload']);
  });

  it('ended: the "subscription ended" notice with "Renew your subscription"', async () => {
    const { mount, done } = run('ended');
    expect(await done).toBe('ended');
    expect(mount).not.toHaveBeenCalled();
    expect(notice().textContent).toContain(en.dashboardGate.ended);
    const renew = el<HTMLAnchorElement>('[data-testid="dashboard-gate-renew-link"]');
    expect(renew.getAttribute('href')).toBe('/subscribe/');
    expect(renew.textContent).toBe('Renew your subscription');
    expect(signIn().hidden).toBe(true);
    expect(dashboard().hidden).toBe(true);
  });

  it('unavailable: the error notice, and the name, summary and "what you get" stay visible', async () => {
    const { mount, done } = run('unavailable');
    expect(await done).toBe('unavailable');
    expect(mount).not.toHaveBeenCalled();
    expect(notice().getAttribute('role')).toBe('alert');
    expect(notice().getAttribute('data-rm-tone')).toBe('error');
    expect(notice().textContent).toContain(en.dashboardGate.unavailable);
    for (const selector of ['[data-rm-gate-heading]', '[data-rm-dashboard-summary]', '[data-rm-gate-offer]']) {
      expect(el(selector).hidden, selector).toBe(false);
      expect(el(selector).closest('[hidden]'), selector).toBeNull();
    }
  });

  it('on a free dashboard does nothing and never asks for access', async () => {
    load('free-dashboard.html');
    const before = document.body.innerHTML;
    const { access, mount, done } = run('signed-out');
    expect(await done).toBe('free');
    expect(access).not.toHaveBeenCalled();
    expect(mount).not.toHaveBeenCalled();
    expect(document.body.innerHTML).toBe(before);
  });

  it('the name, summary and "what you get" are in the HTML before the gate runs (ADR-006)', () => {
    const parsed = new DOMParser().parseFromString(fixtureHtml('subscriber-dashboard.html'), 'text/html');
    expect(parsed.querySelector('[data-rm-gate-heading]')?.textContent).toBe('Parties');
    expect(parsed.querySelector('[data-rm-dashboard-summary]')?.textContent).toMatch(/\w+/);
    expect(parsed.querySelector('[data-rm-gate-offer] h2')?.textContent).toBe('What you get with this dashboard');
    expect(parsed.querySelectorAll('[data-rm-gate-offer] li').length).toBeGreaterThan(0);
    for (const selector of ['[data-rm-gate-heading]', '[data-rm-dashboard-summary]', '[data-rm-gate-offer]']) {
      expect(parsed.querySelector(selector)?.closest('[hidden]'), selector).toBeNull();
    }
    expect(parsed.querySelector('[data-rm-gate-dashboard]')?.hasAttribute('hidden')).toBe(true);
    expect(parsed.querySelector('[data-rm-gate-dashboard]')?.childElementCount).toBe(0);
  });

  it('after coming back from sign-in, moves focus to the dashboard heading once it mounts', async () => {
    const back = run('subscribed', `?${GATE_RETURN_QUERY}`);
    await back.done;
    expect(document.activeElement).toBe(el('[data-rm-gate-heading]'));

    load('subscriber-dashboard.html');
    (document.activeElement as HTMLElement | null)?.blur();
    const plain = run('subscribed');
    await plain.done;
    expect(document.activeElement).not.toBe(el('[data-rm-gate-heading]'));
  });
});

describe('a fresh check after sign-in (U5, U6 review finding)', () => {
  const SUBSCRIBED_BODY = { available: true, signedIn: true, plan: 'monthly', status: 'active', active: true, currentPeriodEnd: '2027-01-07T10:00:00.000Z', cancelAtPeriodEnd: false, message: null };

  /** The visitor was signed out a minute ago, and the cache still says so. */
  function cachedSignedOut(): void {
    vi.stubGlobal('sessionStorage', memoryStorage());
    sessionStorage.setItem(ACCESS_CACHE_KEY, JSON.stringify({ result: 'signed-out', at: Date.now() - 60_000 }));
  }

  const subscribedFetch = () => vi.fn<BillingFetch>(async () => new Response(JSON.stringify(SUBSCRIBED_BODY), { status: 200 }));

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('coming back from sign-in, asks the server afresh, so a visitor with a cached signed-out sees the dashboard', async () => {
    cachedSignedOut();
    window.history.replaceState(null, '', `${PAGE_PATH}?${GATE_RETURN_QUERY}`);
    const fetchFn = subscribedFetch();
    const mount = vi.fn();
    await expect(initDashboardGate(document, { fetchFn, mount, language: 'en' })).resolves.toBe('subscribed');
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(mount).toHaveBeenCalledTimes(1);
    expect(dashboard().hidden).toBe(false);
  });

  it('removes rm-gate=signed-in from the address bar after reading it, so a reload uses the cache again', async () => {
    cachedSignedOut();
    window.history.replaceState(null, '', `${PAGE_PATH}?lang=sv&${GATE_RETURN_QUERY}#charts`);
    await initDashboardGate(document, { fetchFn: subscribedFetch(), mount: vi.fn(), language: 'en' });
    expect(window.location.pathname).toBe(PAGE_PATH);
    expect(window.location.search).toBe('?lang=sv');
    expect(window.location.hash).toBe('#charts');

    load('subscriber-dashboard.html');
    const reload = subscribedFetch();
    await initDashboardGate(document, { fetchFn: reload, mount: vi.fn(), language: 'en' });
    expect(reload).not.toHaveBeenCalled();
  });
});
