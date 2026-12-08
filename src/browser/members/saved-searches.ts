/**
 * @module Members/SavedSearches
 * @description The saved searches page, `/members/saved-searches/` (unit
 * U8, finishing U7's AC8.12.1 and AC8.12.2): each saved search, the ones
 * with items in their latest alert marked "New" with the count, and a
 * delete button per search.
 *
 * U7's `/api/saved-searches` answers every refusal with the same 401, so
 * the page runs the access check through `/api/members-briefings` first
 * and gets the right signed-out, expired or lapsed notice. A delete is
 * `DELETE /api/saved-searches?id=…`; the result is announced in a live
 * region and focus moves to the list heading.
 *
 * Loaded lazily by `src/browser/main.ts` into `#members-saved-searches`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { currentLanguage, t } from '../i18n/index.js';
import { defaultFetch, formatDate, type BillingFetch } from '../billing/api.js';
import {
  MEMBERS_BRIEFINGS_ENDPOINT,
  SAVED_SEARCHES_ENDPOINT,
  asText,
  currentPath,
  element,
  findGate,
  isRecord,
  openGate,
  requestMembers,
} from './gate.js';

export interface SavedSearchesOptions {
  readonly fetchFn?: BillingFetch;
  readonly language?: string;
  readonly root?: ParentNode;
  readonly returnTo?: string;
}

interface Elements {
  readonly list: HTMLElement;
  readonly status: HTMLElement;
  readonly heading: HTMLElement | null;
}

function emptyNote(): HTMLElement {
  const empty = element('p', t('members.searches.empty'));
  empty.setAttribute('data-rm-members-empty', '');
  return empty;
}

async function removeSearch(els: Elements, fetchFn: BillingFetch, id: string, item: HTMLElement, button: HTMLButtonElement): Promise<void> {
  button.disabled = true;
  // A 404 means it is already gone, which is what the reader asked for.
  const ok = await fetchFn(`${SAVED_SEARCHES_ENDPOINT}?id=${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'include' })
    .then((response) => response.ok || response.status === 404, () => false);
  if (!ok) {
    button.disabled = false;
    els.status.textContent = t('members.searches.deleteFailed');
    return;
  }
  item.remove();
  els.status.textContent = t('members.searches.deleted');
  if (els.list.children.length === 0) els.list.replaceWith(emptyNote());
  els.heading?.focus();
}

function searchItem(els: Elements, fetchFn: BillingFetch, search: Record<string, unknown>, language: string): HTMLLIElement {
  const id = asText(search.id);
  const query = asText(search.query);
  const newItems = typeof search.newItems === 'number' ? search.newItems : 0;
  const item = element('li', '', 'rm-members-item');
  item.setAttribute('data-rm-members-search-item', '');
  const title = element('p', '', 'rm-members-item-title');
  title.append(element('span', query));
  if (newItems > 0) {
    const mark = element('span', t('members.searches.new'), 'rm-members-new');
    mark.setAttribute('data-rm-members-new', '');
    title.append(document.createTextNode(' '), mark);
  }
  item.append(title);
  if (newItems > 0) item.append(element('p', t('members.searches.newCount', { count: newItems }), 'rm-members-help'));
  const created = asText(search.createdAt);
  if (created) item.append(element('p', t('members.searches.savedOn', { date: formatDate(created, language), interpolation: { escapeValue: false } }), 'rm-members-help'));
  const button = element('button', t('members.searches.delete'), 'rm-button rm-button--secondary');
  button.type = 'button';
  button.setAttribute('aria-label', t('members.searches.deleteLabel', { query, interpolation: { escapeValue: false } }));
  button.addEventListener('click', () => void removeSearch(els, fetchFn, id, item, button));
  item.append(button);
  return item;
}

export async function initSavedSearches(options: SavedSearchesOptions = {}): Promise<void> {
  const root = options.root ?? document;
  const gate = findGate(root);
  const list = root.querySelector<HTMLElement>('[data-rm-members-searches]');
  const status = root.querySelector<HTMLElement>('[data-rm-members-status]');
  if (!gate || !list || !status) return;
  const els: Elements = { list, status, heading: root.querySelector<HTMLElement>('[data-rm-members-searches-heading]') };
  const fetchFn = options.fetchFn ?? defaultFetch;
  const language = options.language ?? currentLanguage();
  const opened = await openGate(gate, fetchFn, MEMBERS_BRIEFINGS_ENDPOINT, options.returnTo ?? currentPath());
  if (opened === null) return;
  const reply = await requestMembers(fetchFn, SAVED_SEARCHES_ENDPOINT);
  if (reply.kind !== 'ok' || !isRecord(reply.body) || !Array.isArray(reply.body.searches)) {
    status.textContent = t('members.searches.failed');
    return;
  }
  const searches = reply.body.searches.filter(isRecord).filter((search) => asText(search.id) !== '');
  if (searches.length === 0) {
    list.replaceWith(emptyNote());
    return;
  }
  list.replaceChildren(...searches.map((search) => searchItem(els, fetchFn, search, language)));
}

/** Entry point for the lazy loader in `src/browser/main.ts`. */
export async function init(): Promise<void> {
  await initSavedSearches();
}
