/**
 * @module supabase/functions/_shared/alerts/digest
 * @description Pure saved-search matching and grouping for the nightly
 * alerts job (unit U7, AC8.12.2–AC8.12.4). No I/O: the job passes the
 * candidates, the search index and the time.
 *
 * A saved search is matched with U3's {@link matchQuery} against the built
 * search index (`data/search-index.json`). An entry is new when it is dated
 * on or after the UTC day of the search's `last_matched_at` and was not in
 * the search's last alert (`newItemIds`): index entries carry a day, not a
 * time, so the day comparison keeps an item that reaches the index later on
 * its own day, and the id check keeps it from being sent twice.
 *
 * {@link planDigests} makes at most one digest per search per day
 * (AC8.12.3), and none for a search with no new items, a search that
 * already had today's digest, or an owner who is not active now (U6's
 * `isActive`, AC8.12.4). Deleted searches are not loaded at all.
 *
 * This module is used by the Node job only: it imports U3's matcher from
 * `src/browser/shared/analytics/search.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { matchQuery, type SearchIndexFile, type SearchKind } from '../../../../src/browser/shared/analytics/search.ts';
import { isActive } from '../billing/status.ts';
import type { AlertCandidate, SavedSearch } from './store.ts';

/** One new item in an alert. */
export interface DigestItem {
  id: string;
  kind: SearchKind;
  title: string;
  url: string;
  /** ISO day the item is dated. */
  publishedOn: string;
}

export interface PlannedDigest {
  search: SavedSearch;
  /** The UTC day of the run, `YYYY-MM-DD`. */
  digestOn: string;
  /** The items the email lists, newest first, at most {@link MAX_ITEMS_PER_EMAIL}. */
  items: DigestItem[];
  /** Every new item id, stored so the members' area can mark them new. */
  itemIds: string[];
  totalNew: number;
}

/** Items listed in one alert email; the rest are counted. */
export const MAX_ITEMS_PER_EMAIL = 20;

/** The UTC calendar day of `at`, `YYYY-MM-DD`. */
export function digestDay(at: Date): string {
  return at.toISOString().slice(0, 10);
}

/** Every new match for `search`, newest first. */
export function newItemsFor(search: SavedSearch, index: Pick<SearchIndexFile, 'entries'>): DigestItem[] {
  const since = digestDay(search.lastMatchedAt);
  const alreadySent = new Set(search.newItemIds);
  const items: DigestItem[] = [];
  for (const entry of matchQuery(index, search.query, { perKind: Number.MAX_SAFE_INTEGER }).matches) {
    if (entry.publishedOn === null || entry.publishedOn < since || alreadySent.has(entry.id)) continue;
    items.push({ id: entry.id, kind: entry.kind, title: entry.title, url: entry.url, publishedOn: entry.publishedOn });
  }
  return items.sort((a, b) => (a.publishedOn === b.publishedOn ? 0 : a.publishedOn < b.publishedOn ? 1 : -1));
}

/** Today's digests: one per active owner's search with new items and no digest yet today. */
export function planDigests(input: { candidates: AlertCandidate[]; index: Pick<SearchIndexFile, 'entries'>; now: Date }): PlannedDigest[] {
  const today = digestDay(input.now);
  const digests: PlannedDigest[] = [];
  for (const { search, subscription } of input.candidates) {
    if (!isActive(subscription, input.now) || search.lastDigestOn === today) continue;
    const items = newItemsFor(search, input.index);
    if (items.length === 0) continue;
    digests.push({
      search,
      digestOn: today,
      items: items.slice(0, MAX_ITEMS_PER_EMAIL),
      itemIds: items.map((item) => item.id),
      totalNew: items.length,
    });
  }
  return digests;
}
