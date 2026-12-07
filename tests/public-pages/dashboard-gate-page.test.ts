/**
 * @file tests/public-pages/dashboard-gate-page.test.ts
 * @description The whole subscriber-gate path on the fixture pages
 * (US-0405 U6, US1.8, ADR-002): a stubbed `BillingFetch` answers
 * `GET /api/subscription-status`, and `fetchStatus` → `accessFromStatus` →
 * the 5-minute cache → the gate run for real, with no injected access
 * function.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BillingFetch } from '../../src/browser/billing/api.js';
import { initDashboardGate } from '../../src/browser/dashboards/gate.js';
import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import { ACCESS_CACHE_KEY } from '../../src/browser/members/access.js';
import { fixturePath } from './fixtures.js';

interface Reply {
  status: number;
  body: unknown;
}

const STATUS_URL = '/api/subscription-status';
const ACTIVE: Reply = {
  status: 200,
  body: { available: true, signedIn: true, plan: 'yearly', status: 'active', active: true, currentPeriodEnd: '2027-06-01T00:00:00.000Z', cancelAtPeriodEnd: false, message: null },
};
const SIGNED_OUT: Reply = { status: 200, body: { available: true, signedIn: false } };
const UNAVAILABLE: Reply = { status: 503, body: { available: false } };

function stubFetch(reply: Reply) {
  return vi.fn<BillingFetch>(async (url) => {
    if (url !== STATUS_URL) throw new TypeError(`no stub for ${url}`);
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  });
}

/** A real in-memory Storage; `tests/setup.ts` replaces `sessionStorage` with a no-op mock. */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, String(value));
    },
  };
}

function loadPage(name: string): void {
  const parsed = new DOMParser().parseFromString(readFileSync(fixturePath('gate', name), 'utf8'), 'text/html');
  document.body.innerHTML = parsed.body.innerHTML;
}

function openPage(fetchFn: BillingFetch, pathname = '/dashboards/parties.html') {
  const mount = vi.fn((container: HTMLElement) => {
    container.textContent = 'chart';
  });
  const done = initDashboardGate(document, { fetchFn, mount, language: 'en', location: { pathname, search: '' } });
  return { mount, done };
}

const notice = (): HTMLElement => document.querySelector<HTMLElement>('[data-rm-gate-notice]')!;
const dashboard = (): HTMLElement => document.querySelector<HTMLElement>('[data-rm-gate-dashboard]')!;

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  vi.stubGlobal('sessionStorage', memoryStorage());
  loadPage('subscriber-dashboard.html');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('subscriber gate on a fixture page, end to end', () => {
  it('an active subscriber sees the mounted dashboard', async () => {
    const fetchFn = stubFetch(ACTIVE);
    const { mount, done } = openPage(fetchFn);
    expect(await done).toBe('subscribed');
    expect(fetchFn).toHaveBeenCalledWith(STATUS_URL, expect.objectContaining({ credentials: 'include' }));
    expect(mount).toHaveBeenCalledTimes(1);
    expect(dashboard().hidden).toBe(false);
    expect(dashboard().textContent).toBe('chart');
    expect(notice().hidden).toBe(true);
  });

  it('a signed-out visitor sees the "For subscribers" notice', async () => {
    const { mount, done } = openPage(stubFetch(SIGNED_OUT));
    expect(await done).toBe('for-subscribers');
    expect(mount).not.toHaveBeenCalled();
    expect(notice().textContent).toContain(en.dashboardGate.title);
    expect(dashboard().hidden).toBe(true);
  });

  it('a second gated page within 5 minutes makes no second request', async () => {
    const fetchFn = stubFetch(ACTIVE);
    await openPage(fetchFn).done;
    loadPage('subscriber-dashboard.html');
    const second = openPage(fetchFn, '/dashboards/coalitions.html');
    expect(await second.done).toBe('subscribed');
    expect(second.mount).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('a 503 shows the error notice, keeps the page usable and caches nothing', async () => {
    const { mount, done } = openPage(stubFetch(UNAVAILABLE));
    expect(await done).toBe('unavailable');
    expect(mount).not.toHaveBeenCalled();
    expect(notice().getAttribute('role')).toBe('alert');
    expect(notice().textContent).toContain(en.dashboardGate.unavailable);
    for (const selector of ['[data-rm-gate-heading]', '[data-rm-dashboard-summary]', '[data-rm-gate-offer]']) {
      expect(document.querySelector(selector)?.closest('[hidden]'), selector).toBeNull();
    }
    expect(sessionStorage.getItem(ACCESS_CACHE_KEY)).toBeNull();
  });

  it('a free fixture page makes no request at all', async () => {
    loadPage('free-dashboard.html');
    const fetchFn = stubFetch(ACTIVE);
    const { mount, done } = openPage(fetchFn, '/dashboards/attendance.html');
    expect(await done).toBe('free');
    expect(fetchFn).not.toHaveBeenCalled();
    expect(mount).not.toHaveBeenCalled();
  });
});
