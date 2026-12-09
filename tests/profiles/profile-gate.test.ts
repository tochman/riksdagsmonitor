/**
 * @module Tests/Profiles/ProfileGate
 * @description The subscriber gate on a profile page (US-0106 U2, US1.5,
 * AC1.5.2, AC1.5.3, AC1.5.4, NFR7, DashboardAccessGate): the two profile
 * kinds in the access policy beside the 14 dashboards; only the basics while
 * the subscription is checked or cannot be read; for subscribers the
 * container goes to ProfileView once, through the lazy loader's dynamic
 * import, and the locked panel stays hidden; for everyone else the locked
 * panel shows and ProfileView never loads. The page entry reads the person
 * id and kind from the page.
 *
 * `main.ts` starts itself when imported; as in the dashboard wiring test,
 * `fetch` is stubbed and that first start-up finishes on an empty document.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { signInHref, type BillingFetch } from '../../src/browser/billing/api.js';
import { DASHBOARD_ACCESS, PROFILE_ACCESS, accessOf, tierOf } from '../../src/browser/dashboards/access-policy.js';
import { GATE_RETURN_QUERY } from '../../src/browser/dashboards/gate.js';
import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import type { LazyDashboard } from '../../src/browser/lazy-loader.js';
import { ACCESS_CACHE_KEY } from '../../src/browser/members/access.js';
import { logger } from '../../src/browser/shared/logger.js';
import { MEMBER, MEMBER_ID, MINISTER, loadProfile } from './fixtures.js';

const pageModule = vi.hoisted(() => ({ init: vi.fn(async () => undefined), initBasics: vi.fn(async () => undefined) }));
vi.mock('../../src/browser/profiles/page.js', () => pageModule);
const viewModule = vi.hoisted(() => ({ mountProfileView: vi.fn(async () => ({})) }));
vi.mock('../../src/browser/profiles/profile-view.js', () => viewModule);

type StartDashboards = typeof import('../../src/browser/main.js').startDashboards;
let startDashboards: StartDashboards;

const SUBSCRIBED = { available: true, signedIn: true, active: true, status: 'active', plan: 'monthly' };
const SIGNED_OUT = { available: true, signedIn: false };
const ENDED = { available: true, signedIn: true, active: false, status: 'canceled', plan: 'monthly' };
const PATH = `/profiles/members/${MEMBER_ID}.html`;

function statusFetch(body: unknown, status = 200) {
  let release: () => void = () => undefined;
  const wait = new Promise<void>((resolve) => { release = resolve; });
  const fetchFn = vi.fn<BillingFetch>(async () => {
    await wait;
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  });
  return { fetchFn, release };
}

function lazySpy() {
  const lazyLoad = vi.fn((_dashboards: LazyDashboard[], _options: IntersectionObserverInit): IntersectionObserver | undefined => undefined);
  const handed = (): LazyDashboard[] => lazyLoad.mock.calls.flatMap(([dashboards]) => dashboards);
  return { lazyLoad, handed };
}

const q = <T extends HTMLElement = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
const basicsShown = (): void => {
  expect(q('h1').textContent).toBe(MEMBER.name);
  expect(q('[data-rm-profile-free]').hidden).toBe(false);
  expect(q('[data-testid="profile-roles"]').children.length).toBeGreaterThan(0);
};

async function start(body: unknown, status = 200) {
  const { fetchFn, release } = statusFetch(body, status);
  const { lazyLoad, handed } = lazySpy();
  const done = startDashboards({ fetchFn, lazyLoad, language: 'en', location: { pathname: PATH, search: '' } });
  await vi.waitFor(() => expect(fetchFn).toHaveBeenCalled());
  return { done, release, handed, fetchFn };
}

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
  sessionStorage.removeItem(ACCESS_CACHE_KEY);
  localStorage.removeItem(ACCESS_CACHE_KEY);
  pageModule.init.mockClear();
  pageModule.initBasics.mockClear();
  viewModule.mountProfileView.mockClear();
  loadProfile(MEMBER);
});

describe('the profile gate (US1.5)', () => {
  it('lists the two profile kinds for subscribers, with their container, beside the dashboards', () => {
    expect(PROFILE_ACCESS.map((entry) => [entry.slug, entry.tier, entry.containerId])).toEqual([
      ['profile-member', 'subscribers', 'profile-view'],
      ['profile-minister', 'subscribers', 'profile-view'],
    ]);
    expect(tierOf('profile-member')).toBe('subscribers');
    expect(accessOf('profile-minister').containerId).toBe('profile-view');
    expect(Object.isFrozen(PROFILE_ACCESS)).toBe(true);
  });

  it('shows only the basics while the subscription is checked, and when it cannot be read (AC1.5.4)', async () => {
    const { done, release, handed } = await start({}, 503);
    expect(q('[data-rm-gate]').getAttribute('data-rm-gate-state')).toBe('checking');
    expect(q('[data-rm-gate-status]').textContent).toBe('Checking your subscription…');
    basicsShown();
    expect(q('[data-rm-gate-locked]').hidden).toBe(true);
    expect(q('[data-rm-gate-dashboard]').hidden).toBe(true);
    release();
    expect(await done).toBe('unavailable');
    expect(q('[data-rm-gate-notice]').textContent).toContain('only the free part of this profile is shown');
    expect(q('[data-rm-gate-notice]').getAttribute('role')).toBe('alert');
    basicsShown();
    expect(q('[data-rm-gate-locked]').hidden).toBe(true);
    expect(q('[data-rm-gate-dashboard]').hidden).toBe(true);
    expect(handed().map((entry) => entry.containerId)).not.toContain('profile-view');
  });

  it('for a subscriber, hands the container to ProfileView once through a dynamic import, and keeps the locked panel hidden (AC1.5.3)', async () => {
    const { done, release, handed } = await start(SUBSCRIBED);
    expect(handed().map((entry) => entry.containerId)).not.toContain('profile-view');
    release();
    expect(await done).toBe('subscribed');
    const views = handed().filter((entry) => entry.containerId === 'profile-view');
    expect(views).toHaveLength(1);
    expect(pageModule.init).not.toHaveBeenCalled();
    await views[0]!.loader();
    expect(pageModule.init).toHaveBeenCalledTimes(1);
    expect(q('[data-rm-gate-dashboard]').hidden).toBe(false);
    expect(q('[data-rm-gate-locked]').hidden).toBe(true);
    expect(q('[data-rm-gate-notice]').hidden).toBe(true);
  });

  it('for everyone else, shows the locked panel and never loads ProfileView (AC1.5.2, NFR7)', async () => {
    const signedOut = await start(SIGNED_OUT);
    signedOut.release();
    expect(await signedOut.done).toBe('for-subscribers');
    expect(q('[data-rm-gate-locked]').hidden).toBe(false);
    expect(q('[data-testid="profile-sign-in-link"]').getAttribute('href')).toBe(signInHref(`${PATH}?${GATE_RETURN_QUERY}`));
    expect(q('[data-rm-gate-notice]').hidden, 'the locked panel carries Subscribe and Sign in').toBe(true);
    expect(q('[data-rm-gate-free]').hidden).toBe(true);
    expect(signedOut.handed().map((entry) => entry.containerId)).not.toContain('profile-view');

    sessionStorage.removeItem(ACCESS_CACHE_KEY);
    localStorage.removeItem(ACCESS_CACHE_KEY);
    loadProfile(MINISTER);
    const ended = await start(ENDED);
    ended.release();
    expect(await ended.done).toBe('ended');
    expect(q('[data-rm-gate-locked]').hidden).toBe(false);
    expect(q('[data-rm-gate-notice]').textContent).toContain('Renew it to see the full profile again.');
    expect(ended.handed().map((entry) => entry.containerId)).not.toContain('profile-view');
    expect(q('[data-rm-gate-dashboard]').hidden).toBe(true);
    expect(pageModule.init).not.toHaveBeenCalled();
    expect(viewModule.mountProfileView).not.toHaveBeenCalled();
  });

  it('the page entry mounts ProfileView with the person id, kind, name and path read from the page', async () => {
    const page = await vi.importActual<typeof import('../../src/browser/profiles/page.js')>('../../src/browser/profiles/page.js');
    await page.initProfileView(document);
    expect(viewModule.mountProfileView).toHaveBeenCalledTimes(1);
    const options = viewModule.mountProfileView.mock.calls[0] as unknown as [{ container: HTMLElement; kind: string; personId: string; name: string; path: string }];
    expect(options[0].container).toBe(q('#profile-view'));
    expect(options[0].kind).toBe('member');
    expect(options[0].personId).toBe(MEMBER_ID);
    expect(options[0].name).toBe(MEMBER.name);
    expect(options[0].path).toBe(`profiles/members/${MEMBER_ID}.html`);
  });

  it('keeps the dashboard access contract: 14 dashboards, no profile kind among them', () => {
    expect(DASHBOARD_ACCESS).toHaveLength(14);
    expect(DASHBOARD_ACCESS.some((entry) => entry.slug.startsWith('profile'))).toBe(false);
    expect(tierOf('attendance')).toBe('free');
    expect(tierOf('parties')).toBe('subscribers');
    expect(() => tierOf('profile-unknown')).toThrow(/profile-unknown/);
  });
});
