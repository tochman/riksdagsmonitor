/**
 * @module tests/supabase/alerts/digest
 * @description Pure saved-search matching and grouping (unit U7): new
 * matches are grouped per search with U3's `matchQuery`, one digest per
 * search per day however many items match (AC8.12.3), only entries dated on
 * or after the search's `last_matched_at` day and not already alerted count,
 * no digest without new items, and lapsed owners and deleted searches get
 * nothing (AC8.12.4).
 */

import { describe, expect, it } from 'vitest';
import type { SearchIndexEntry } from '../../../src/browser/shared/analytics/search.js';
import type { AlertCandidate, SavedSearch } from '../../../supabase/functions/_shared/alerts/store.js';
import {
  MAX_ITEMS_PER_EMAIL,
  digestDay,
  newItemsFor,
  planDigests,
} from '../../../supabase/functions/_shared/alerts/digest.js';

const NOW = new Date('2026-12-06T05:00:00Z');
const ACTIVE = { status: 'active' as const, currentPeriodEnd: new Date('2027-01-01T00:00:00Z'), cancelAtPeriodEnd: false };
const LAPSED = { status: 'canceled' as const, currentPeriodEnd: new Date('2026-12-01T00:00:00Z'), cancelAtPeriodEnd: false };

function entry(id: string, title: string, publishedOn: string | null, kind: SearchIndexEntry['kind'] = 'vote'): SearchIndexEntry {
  return {
    id,
    kind,
    title,
    url: `https://data.riksdagen.se/votering/${id}/html`,
    terms: title.toLocaleLowerCase('sv').split(/\s+/),
    publishedOn,
  };
}

function search(overrides: Partial<SavedSearch> = {}): SavedSearch {
  return {
    id: 'search-1',
    accountId: 'acct-1',
    query: 'budget',
    language: 'en',
    createdAt: new Date('2026-12-01T10:00:00Z'),
    lastMatchedAt: new Date('2026-12-05T05:00:00Z'),
    lastDigestOn: null,
    newItemIds: [],
    ...overrides,
  };
}

const INDEX = {
  entries: [
    entry('vote:old', 'Budget old', '2026-12-04'),
    entry('vote:sent', 'Budget sent yesterday', '2026-12-05'),
    entry('vote:new1', 'Budget new one', '2026-12-05'),
    entry('vote:new2', 'Budget new two', '2026-12-06'),
    entry('vote:other', 'Skatt new', '2026-12-06'),
    entry('member:undated', 'Budget person', null, 'member'),
  ],
};

describe('digestDay', () => {
  it('is the UTC calendar day', () => {
    expect(digestDay(new Date('2026-12-06T23:59:59Z'))).toBe('2026-12-06');
  });
});

describe('newItemsFor', () => {
  it('keeps only matches dated on or after the last_matched_at day that were not already alerted, newest first', () => {
    const items = newItemsFor(search({ newItemIds: ['vote:sent'] }), INDEX);
    expect(items.map((item) => item.id)).toEqual(['vote:new2', 'vote:new1']);
    expect(items[0]).toEqual({ id: 'vote:new2', kind: 'vote', title: 'Budget new two', url: 'https://data.riksdagen.se/votering/vote:new2/html', publishedOn: '2026-12-06' });
  });
});

describe('planDigests', () => {
  it('groups new matches per search, one digest each', () => {
    const candidates: AlertCandidate[] = [
      { search: search(), subscription: ACTIVE },
      { search: search({ id: 'search-2', query: 'skatt', language: 'sv' }), subscription: ACTIVE },
    ];
    const digests = planDigests({ candidates, index: INDEX, now: NOW });
    expect(digests.map((d) => [d.search.id, d.items.map((i) => i.id)])).toEqual([
      ['search-1', ['vote:new2', 'vote:sent', 'vote:new1']],
      ['search-2', ['vote:other']],
    ]);
    expect(digests[0].digestOn).toBe('2026-12-06');
  });

  it('makes one digest per search per day even with many items, capping the email list but keeping every id', () => {
    const many = { entries: Array.from({ length: 30 }, (_, i) => entry(`vote:${i}`, `Budget ${i}`, '2026-12-06')) };
    const digests = planDigests({ candidates: [{ search: search(), subscription: ACTIVE }], index: many, now: NOW });
    expect(digests).toHaveLength(1);
    expect(digests[0].items).toHaveLength(MAX_ITEMS_PER_EMAIL);
    expect(digests[0].itemIds).toHaveLength(30);
    expect(digests[0].totalNew).toBe(30);
  });

  it('makes no digest when there are no new items, or when the search already had today’s digest', () => {
    const candidates: AlertCandidate[] = [
      { search: search({ query: 'nothing matches this' }), subscription: ACTIVE },
      { search: search({ id: 'search-2', lastDigestOn: '2026-12-06' }), subscription: ACTIVE },
    ];
    expect(planDigests({ candidates, index: INDEX, now: NOW })).toEqual([]);
  });

  it('excludes lapsed owners and searches with no subscription (AC8.12.4)', () => {
    const candidates: AlertCandidate[] = [
      { search: search({ id: 'lapsed' }), subscription: LAPSED },
      { search: search({ id: 'none' }), subscription: null },
    ];
    expect(planDigests({ candidates, index: INDEX, now: NOW })).toEqual([]);
  });

  it('gives a deleted search nothing: only the searches passed in are planned', () => {
    const digests = planDigests({ candidates: [{ search: search({ id: 'kept' }), subscription: ACTIVE }], index: INDEX, now: NOW });
    expect(digests.map((d) => d.search.id)).toEqual(['kept']);
  });
});
