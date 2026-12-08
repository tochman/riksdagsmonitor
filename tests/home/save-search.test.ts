/**
 * @file tests/home/save-search.test.ts
 * @description The "Save this search" button under the homepage search
 * (unit U7, AC8.12.1). Signed in and active, the button posts the query and
 * the page language and confirms with a link to the saved searches in the
 * members' area; signed out, a Subscribe link shows instead; lapsed, a
 * renew message; at the limit, its message; a network failure offers a
 * retry. A Swedish page saves `sv`, any other language `en`. The `alerts.*`
 * texts exist in all 14 locales. `fetch` is a stub.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { renderHomeMain, type HomeInput } from '../../scripts/generate-homepage/sections.js';
import { seatSplit } from '../../scripts/generate-homepage/seats.js';
import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import type { BillingFetch } from '../../src/browser/billing/api.js';
import { initHomeSearch } from '../../src/browser/home/search.js';
import { SAVED_SEARCHES_ENDPOINT, initSaveSearch, savedSearchLanguage } from '../../src/browser/home/save-search.js';
import type { SearchIndexFile } from '../../src/browser/shared/analytics/search.js';

const INPUT: HomeInput = {
  seats: seatSplit(new Map([['S', 107], ['M', 68], ['SD', 72], ['-', 102]])),
  term: '2022–2026',
  thisWeek: { en: { quietWeek: true, items: [] }, sv: { quietWeek: true, items: [] } },
};

const INDEX: SearchIndexFile = {
  version: 1,
  generatedAt: '2026-12-06T00:00:00Z',
  startDate: '2018-09-24',
  counts: { member: 0, vote: 1, document: 0 },
  entries: [{ id: 'vote:A', kind: 'vote', title: 'FiU1 Statens budget', url: 'https://data.riksdagen.se/votering/A/html', terms: ['fiu1', 'statens', 'budget'], publishedOn: '2026-12-05' }],
};

const ACTIVE = { available: true, signedIn: true, plan: 'monthly', status: 'active', active: true, currentPeriodEnd: '2027-01-05T00:00:00Z', cancelAtPeriodEnd: false, message: null };

type Reply = { status: number; body: unknown } | 'network-error';

/** Answers `/api/subscription-status` with `status`, and each POST with the next of `posts`. */
function stubFetch(status: Reply, posts: Reply[] = []) {
  const fetchFn = vi.fn<BillingFetch>(async (url, init) => {
    const reply = init?.method === 'POST' ? posts.shift() : status;
    if (!reply || reply === 'network-error') throw new TypeError(`network error for ${url}`);
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'Content-Type': 'application/json' } });
  });
  return fetchFn;
}

function mount(): HTMLFormElement {
  document.body.innerHTML = renderHomeMain(INPUT);
  return document.querySelector<HTMLFormElement>('form[data-rm-home-search]')!;
}

function submit(form: HTMLFormElement, query: string): void {
  form.querySelector<HTMLInputElement>('input[type="search"]')!.value = query;
  form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
}

function box(): HTMLElement {
  return document.querySelector<HTMLElement>('[data-rm-save-search]')!;
}

/** Waits until `selector` exists inside the save area (throws until then, so `vi.waitFor` retries). */
function inBox<T extends Element>(selector: string): Promise<T> {
  return vi.waitFor(() => {
    const found = box()?.querySelector<T>(selector);
    if (!found) throw new Error(`${selector} not shown yet`);
    return found;
  });
}

function postBodies(fetchFn: ReturnType<typeof stubFetch>): unknown[] {
  return fetchFn.mock.calls.filter(([, init]) => init?.method === 'POST').map(([, init]) => JSON.parse(String(init?.body)));
}

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('save this search', () => {
  it('signed in and active, shows the button under the homepage search, posts the query and language, and confirms with the members’ area link', async () => {
    const fetchFn = stubFetch({ status: 200, body: ACTIVE }, [{ status: 201, body: { search: { id: 's1', query: 'budget' } } }]);
    const form = mount();
    initHomeSearch(document, { fetchIndex: async () => INDEX, saveSearch: { fetchFn, language: 'en' } });
    submit(form, 'budget');
    const button = await inBox<HTMLButtonElement>('button[data-rm-save-search-button]');
    expect(box().hidden).toBe(false);
    expect(button.textContent).toBe(en.alerts.save.button);
    button.click();
    await vi.waitFor(() => expect(box().textContent).toContain(en.alerts.save.saved));
    expect(postBodies(fetchFn)).toEqual([{ query: 'budget', language: 'en' }]);
    const [url, init] = fetchFn.mock.calls.find(([, i]) => i?.method === 'POST')!;
    expect(url).toBe(SAVED_SEARCHES_ENDPOINT);
    expect(init?.credentials).toBe('include');
    expect(box().querySelector('a')?.getAttribute('href')).toBe('/members/saved-searches/');
    expect(box().querySelector('a')?.textContent).toBe(en.alerts.links.savedSearches);
  });

  it('signed out, shows the Subscribe link instead of the button', async () => {
    const form = mount();
    initSaveSearch(form, { fetchFn: stubFetch({ status: 200, body: { available: true, signedIn: false } }), language: 'en' });
    submit(form, 'budget');
    const link = await inBox<HTMLAnchorElement>('a');
    expect(link.getAttribute('href')).toBe('/subscribe/');
    expect(link.textContent).toBe(en.alerts.save.signedOut);
    expect(box().querySelector('button')).toBeNull();
  });

  it('signed in with a lapsed subscription, shows the renew message', async () => {
    const form = mount();
    initSaveSearch(form, { fetchFn: stubFetch({ status: 200, body: { ...ACTIVE, active: false, status: 'canceled', message: 'subscription_ended' } }), language: 'en' });
    submit(form, 'budget');
    await vi.waitFor(() => expect(box().textContent).toContain(en.alerts.save.ended));
    expect(box().querySelector('a')?.textContent).toBe(en.alerts.links.renew);
    expect(box().querySelector('button')).toBeNull();
  });

  it('at the limit of 25, shows its message with the members’ area link', async () => {
    const form = mount();
    initSaveSearch(form, { fetchFn: stubFetch({ status: 200, body: ACTIVE }, [{ status: 409, body: { error: 'too_many_searches', limit: 25 } }]), language: 'en' });
    submit(form, 'budget');
    (await inBox<HTMLButtonElement>('button')).click();
    await vi.waitFor(() => expect(box().textContent).toContain(en.alerts.save.limit));
    expect(box().querySelector('a')?.getAttribute('href')).toBe('/members/saved-searches/');
  });

  it('after a network failure, offers a retry that saves', async () => {
    const fetchFn = stubFetch({ status: 200, body: ACTIVE }, ['network-error', { status: 201, body: { search: { id: 's1' } } }]);
    const form = mount();
    initSaveSearch(form, { fetchFn, language: 'en' });
    submit(form, 'budget');
    (await inBox<HTMLButtonElement>('button')).click();
    await vi.waitFor(() => expect(box().textContent).toContain(en.alerts.save.failed));
    const retry = box().querySelector<HTMLButtonElement>('button')!;
    expect(retry.textContent).toBe(en.alerts.save.retry);
    retry.click();
    await vi.waitFor(() => expect(box().textContent).toContain(en.alerts.save.saved));
    expect(postBodies(fetchFn)).toHaveLength(2);
  });

  it('saves sv from a Swedish page and en from any other language', async () => {
    expect(savedSearchLanguage('sv')).toBe('sv');
    expect(savedSearchLanguage('de')).toBe('en');
    expect(savedSearchLanguage('ar')).toBe('en');
    const fetchFn = stubFetch({ status: 200, body: ACTIVE }, [{ status: 201, body: { search: { id: 's1' } } }]);
    const form = mount();
    initSaveSearch(form, { fetchFn, language: 'sv' });
    submit(form, 'skatt');
    (await inBox<HTMLButtonElement>('button')).click();
    await vi.waitFor(() => expect(postBodies(fetchFn)).toEqual([{ query: 'skatt', language: 'sv' }]));
  });

  it('stays hidden for an empty query or when the status cannot be read, and asks for the status once', async () => {
    const fetchFn = stubFetch({ status: 503, body: { available: false } });
    const form = mount();
    initSaveSearch(form, { fetchFn, language: 'en' });
    submit(form, '   ');
    expect(box().hidden).toBe(true);
    submit(form, 'budget');
    submit(form, 'skatt');
    await vi.waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
    expect(box().hidden).toBe(true);
  });
});

describe('alerts.* texts', () => {
  function keys(value: unknown, prefix = ''): string[] {
    if (typeof value !== 'object' || value === null) return [prefix];
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
  }

  it('has the same non-empty alerts.* keys in all 14 locales', () => {
    const dir = resolve(process.cwd(), 'src/browser/i18n/locales');
    const files = readdirSync(dir).filter((file) => file.endsWith('.json'));
    expect(files).toHaveLength(14);
    const expected = keys(en.alerts).sort();
    expect(expected.length).toBeGreaterThan(8);
    for (const file of files) {
      const locale = JSON.parse(readFileSync(resolve(dir, file), 'utf8')) as { alerts?: unknown };
      expect(keys(locale.alerts).sort(), file).toEqual(expected);
      for (const key of expected) {
        const text = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], locale.alerts);
        expect(typeof text === 'string' && text.trim() !== '', `${file} alerts.${key}`).toBe(true);
      }
    }
  });
});
