/**
 * @file tests/members/saved-searches.test.ts
 * @description The saved searches page (unit U8, finishing U7's AC8.12.1
 * and AC8.12.2): each saved search with the items of its last alert marked
 * "New", and a delete button. The page is gated through the briefings
 * endpoint first, because U7's API answers every refusal the same way.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { initI18n } from '../../src/browser/i18n/index.js';
import en from '../../src/browser/i18n/locales/en.json';
import type { BillingFetch } from '../../src/browser/billing/api.js';
import { initSavedSearches } from '../../src/browser/members/saved-searches.js';
import { renderMembersBody } from '../../scripts/generate-content-pages/members.js';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const LIST = {
  limit: 25,
  searches: [
    { id: A, query: 'skatt', language: 'sv', createdAt: '2026-12-01T10:00:00.000Z', newItems: 3, lastDigestOn: '2026-12-05' },
    { id: B, query: 'skola', language: 'en', createdAt: '2026-12-02T10:00:00.000Z', newItems: 0, lastDigestOn: null },
  ],
};

function stubFetch(deleteStatus = 204) {
  return vi.fn<BillingFetch>(async (url, init) => {
    if (url === '/api/members-briefings') return new Response(JSON.stringify({ issues: [] }), { status: 200 });
    if (url === '/api/saved-searches' && (init?.method ?? 'GET') === 'GET') return new Response(JSON.stringify(LIST), { status: 200 });
    if (url.startsWith('/api/saved-searches?id=') && init?.method === 'DELETE') return new Response(null, { status: deleteStatus });
    throw new TypeError(`no stub for ${init?.method ?? 'GET'} ${url}`);
  });
}

function items(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[data-rm-members-search-item]')];
}

beforeAll(async () => {
  await initI18n({ language: 'en', applyToDocument: false, resources: { en } });
});

beforeEach(() => {
  document.body.innerHTML = renderMembersBody('savedSearches');
});

describe('saved searches page', () => {
  it('lists the searches and marks new items "New" (AC8.12.1)', async () => {
    await initSavedSearches({ fetchFn: stubFetch(), language: 'en' });
    expect(items()).toHaveLength(2);
    expect(items()[0].textContent).toContain('skatt');
    expect(items()[0].querySelector('[data-rm-members-new]')?.textContent).toContain(en.members.searches.new);
    expect(items()[0].textContent).toContain('New items in the latest alert: 3');
    expect(items()[1].querySelector('[data-rm-members-new]')).toBeNull();
  });

  it('deletes a search with its own labelled button (AC8.12.2)', async () => {
    const fetchFn = stubFetch();
    await initSavedSearches({ fetchFn, language: 'en' });
    const button = items()[1].querySelector<HTMLButtonElement>('button')!;
    expect(button.getAttribute('aria-label')).toBe('Delete the saved search “skola”');
    button.click();
    await vi.waitFor(() => expect(items()).toHaveLength(1));
    expect(fetchFn).toHaveBeenCalledWith(`/api/saved-searches?id=${B}`, expect.objectContaining({ method: 'DELETE', credentials: 'include' }));
    expect(document.querySelector('[data-rm-members-status]')?.textContent).toBe(en.members.searches.deleted);
  });

  it('keeps the search and says so when the delete fails', async () => {
    await initSavedSearches({ fetchFn: stubFetch(503), language: 'en' });
    items()[0].querySelector<HTMLButtonElement>('button')!.click();
    await vi.waitFor(() => expect(document.querySelector('[data-rm-members-status]')?.textContent).toBe(en.members.searches.deleteFailed));
    expect(items()).toHaveLength(2);
  });

  it('says when there are no saved searches yet', async () => {
    const fetchFn = vi.fn<BillingFetch>(async (url) => new Response(JSON.stringify(url === '/api/members-briefings' ? { issues: [] } : { limit: 25, searches: [] }), { status: 200 }));
    await initSavedSearches({ fetchFn, language: 'en' });
    expect(document.querySelector('[data-rm-members-empty]')?.textContent).toBe(en.members.searches.empty);
  });
});
