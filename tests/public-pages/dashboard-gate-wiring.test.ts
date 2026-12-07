/**
 * @module Tests/PublicPages/DashboardGateWiring
 * @description The dashboard start-up in `src/browser/main.ts` (US-0405
 * U5, ADR-002): on the 10 subscriber pages the dashboard container goes to
 * the lazy loader only after U6's gate says "subscribed"; free pages and
 * pages with no dashboard keep today's path, with no status request. The
 * real pages are loaded into the document, `/api/subscription-status` is a
 * stubbed `BillingFetch`, and a spy stands in for the lazy loader.
 *
 * `main.ts` starts itself when imported. The test stubs `fetch` and waits
 * for that first start-up to finish on the empty document before any page
 * is loaded, so it cannot touch the pages under test.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BillingFetch } from '../../src/browser/billing/api.js';
import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import type { LazyDashboard } from '../../src/browser/lazy-loader.js';
import { logger } from '../../src/browser/shared/logger.js';
import { REPO_ROOT } from './fixtures.js';

type StartDashboards = typeof import('../../src/browser/main.js').startDashboards;
let startDashboards: StartDashboards;

const SUBSCRIBED = { available: true, signedIn: true, active: true, status: 'active', plan: 'monthly' };
const SIGNED_OUT = { available: true, signedIn: false };

function loadPage(file: string): void {
  const parsed = new DOMParser().parseFromString(readFileSync(join(REPO_ROOT, file), 'utf8'), 'text/html');
  // The page's own scripts and stylesheets are not loaded: the test drives the start-up itself.
  for (const node of parsed.body.querySelectorAll('script, link')) node.remove();
  document.body.innerHTML = parsed.body.innerHTML;
}

/** A `BillingFetch` answering `/api/subscription-status` with `body`, released when `release()` is called. */
function statusFetch(body: unknown) {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetchFn = vi.fn<BillingFetch>(async () => {
    await gate;
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
  return { fetchFn, release };
}

/** A spy lazy loader recording every container it is handed. */
function lazySpy() {
  const lazyLoad = vi.fn((_dashboards: LazyDashboard[], _options: IntersectionObserverInit): IntersectionObserver | undefined => undefined);
  const handed = (): string[] => lazyLoad.mock.calls.flatMap(([dashboards]) => dashboards.map((d) => d.containerId));
  return { lazyLoad, handed };
}

const where = (pathname: string) => ({ pathname, search: '' });

beforeAll(async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
  const info = vi.spyOn(logger, 'info');
  document.body.innerHTML = '';
  ({ startDashboards } = await import('../../src/browser/main.js'));
  await vi.waitFor(() => expect(info.mock.calls.some(([message]) => String(message).startsWith('Core initialized'))).toBe(true));
  info.mockRestore();
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('dashboard start-up behind the gate (ADR-002)', () => {
  it('on a subscriber page, does not hand the container to the lazy loader until the gate says "subscribed"', async () => {
    loadPage('dashboards/parties.html');
    const { fetchFn, release } = statusFetch(SUBSCRIBED);
    const { lazyLoad, handed } = lazySpy();
    const done = startDashboards({ fetchFn, lazyLoad, language: 'en', location: where('/dashboards/parties.html') });
    await vi.waitFor(() => expect(fetchFn).toHaveBeenCalled());
    expect(handed()).not.toContain('party-dashboard');
    expect(document.querySelector<HTMLElement>('[data-rm-gate-dashboard]')!.hidden).toBe(true);
    release();
    await expect(done).resolves.toBe('subscribed');
    expect(handed()).toContain('party-dashboard');
  });

  it('a subscribed visitor gets the container handed over exactly once, and the chart import runs as before', async () => {
    loadPage('dashboards/parties.html');
    const { fetchFn, release } = statusFetch(SUBSCRIBED);
    release();
    const chartImport = vi.fn(async () => undefined);
    const { lazyLoad, handed } = lazySpy();
    await startDashboards({ fetchFn, lazyLoad, dashboards: [{ containerId: 'party-dashboard', loader: chartImport }], language: 'en', location: where('/dashboards/parties.html') });
    expect(handed().filter((id) => id === 'party-dashboard')).toHaveLength(1);
    const entry = lazyLoad.mock.calls.flatMap(([dashboards]) => dashboards).find((d) => d.containerId === 'party-dashboard')!;
    await entry.loader();
    expect(chartImport).toHaveBeenCalledTimes(1);
    expect(document.querySelector<HTMLElement>('[data-rm-gate-dashboard]')!.hidden).toBe(false);
  });

  it('a signed-out visitor gets the "For subscribers" notice and the chart import never runs', async () => {
    loadPage('dashboards/parties.html');
    const { fetchFn, release } = statusFetch(SIGNED_OUT);
    release();
    const chartImport = vi.fn(async () => undefined);
    const { lazyLoad, handed } = lazySpy();
    const outcome = await startDashboards({ fetchFn, lazyLoad, dashboards: [{ containerId: 'party-dashboard', loader: chartImport }], language: 'en', location: where('/dashboards/parties.html') });
    expect(outcome).toBe('for-subscribers');
    expect(document.querySelector('[data-rm-gate-notice]')!.textContent).toContain('For subscribers');
    expect(handed()).not.toContain('party-dashboard');
    expect(chartImport).not.toHaveBeenCalled();
  });

  it('a free page hands its container to the lazy loader at once and makes no status request', async () => {
    loadPage('dashboards/attendance.html');
    const { fetchFn } = statusFetch(SUBSCRIBED);
    const { lazyLoad, handed } = lazySpy();
    const outcome = await startDashboards({ fetchFn, lazyLoad, language: 'en', location: where('/dashboards/attendance.html') });
    expect(outcome).toBe('none');
    expect(handed()).toContain('attendance-dashboard');
    expect(lazyLoad).toHaveBeenCalledTimes(1);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('gates the politician page the same way as the 9 subscriber pages', async () => {
    loadPage('politician-dashboard.html');
    const signedOut = statusFetch(SIGNED_OUT);
    signedOut.release();
    const first = lazySpy();
    await expect(startDashboards({ fetchFn: signedOut.fetchFn, lazyLoad: first.lazyLoad, language: 'en', location: where('/politician-dashboard.html') })).resolves.toBe('for-subscribers');
    expect(first.handed()).not.toContain('politician-dashboard');

    loadPage('politician-dashboard.html');
    const subscribed = statusFetch(SUBSCRIBED);
    subscribed.release();
    const second = lazySpy();
    await expect(startDashboards({ fetchFn: subscribed.fetchFn, lazyLoad: second.lazyLoad, language: 'en', location: where('/politician-dashboard.html') })).resolves.toBe('subscribed');
    expect(second.handed().filter((id) => id === 'politician-dashboard')).toHaveLength(1);
  });

  it('a page with no dashboard gate (the hub, the homepage) makes no status request and behaves as before', async () => {
    for (const file of ['dashboard/index.html', 'index.html']) {
      loadPage(file);
      const { fetchFn } = statusFetch(SUBSCRIBED);
      const { lazyLoad } = lazySpy();
      const dashboards: LazyDashboard[] = [{ containerId: 'coalition-status', loader: async () => undefined }, { containerId: 'party-dashboard', loader: async () => undefined }];
      await expect(startDashboards({ fetchFn, lazyLoad, dashboards, language: 'en', location: where(`/${file}`) })).resolves.toBe('none');
      expect(fetchFn, file).not.toHaveBeenCalled();
      expect(lazyLoad, file).toHaveBeenCalledTimes(1);
      expect(lazyLoad.mock.calls[0]![0], file).toEqual(dashboards);
    }
  });
});
