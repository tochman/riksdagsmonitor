/**
 * @module Members/Hub
 * @description The members' area hub, `/members/` (unit U8): links to the
 * voting histories, forecasts, briefings and saved searches, shown only
 * after the access check (through `/api/members-briefings`), with the
 * number of new items in the reader's last alerts from U7's
 * `/api/saved-searches`. When that count cannot be read the line stays
 * hidden; the links still work.
 *
 * Loaded lazily by `src/browser/main.ts` into `#members-hub`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { t } from '../i18n/index.js';
import { defaultFetch, type BillingFetch } from '../billing/api.js';
import { MEMBERS_BRIEFINGS_ENDPOINT, SAVED_SEARCHES_ENDPOINT, currentPath, findGate, isRecord, openGate, requestMembers } from './gate.js';

export interface HubOptions {
  readonly fetchFn?: BillingFetch;
  readonly root?: ParentNode;
  readonly returnTo?: string;
}

/** The sum of `newItems` over the saved searches, or `null` when unreadable. */
export function countNewItems(body: unknown): number | null {
  if (!isRecord(body) || !Array.isArray(body.searches)) return null;
  return body.searches.reduce<number>((sum, search) => sum + (isRecord(search) && typeof search.newItems === 'number' ? search.newItems : 0), 0);
}

export async function initHub(options: HubOptions = {}): Promise<void> {
  const root = options.root ?? document;
  const els = findGate(root);
  if (!els) return;
  const fetchFn = options.fetchFn ?? defaultFetch;
  const opened = await openGate(els, fetchFn, MEMBERS_BRIEFINGS_ENDPOINT, options.returnTo ?? currentPath());
  if (opened === null) return;
  const line = root.querySelector<HTMLElement>('[data-rm-members-new-count]');
  if (!line) return;
  const reply = await requestMembers(fetchFn, SAVED_SEARCHES_ENDPOINT);
  const count = reply.kind === 'ok' ? countNewItems(reply.body) : null;
  if (count === null) return;
  line.textContent = t('members.hub.newCount', { count });
  line.hidden = false;
}

/** Entry point for the lazy loader in `src/browser/main.ts`. */
export async function init(): Promise<void> {
  await initHub();
}
