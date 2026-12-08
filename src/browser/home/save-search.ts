/**
 * @module Home/SaveSearch
 * @description The "Save this search" button under the homepage search
 * (unit U7, AC8.12.1). After a search, it asks U6's
 * `/api/subscription-status` once (never on page load) and shows:
 *
 * - signed in and active: a "Save this search" button. It posts the query
 *   and the page language (`sv` on a Swedish page, `en` on any other) to
 *   `/api/saved-searches`, then confirms with a link to the saved searches
 *   in the members' area (a U8 page). At the limit of 25 it says so; a
 *   network failure offers a retry.
 * - signed out: a "Subscribers can get alerts for this search" link to the
 *   Subscribe page instead of the button.
 * - signed in but lapsed: a renew message with a link to Subscribe.
 * - status unavailable or an empty query: nothing.
 *
 * Texts come from `alerts.*` through the translation layer; elements are
 * built with DOM APIs (`textContent`), never as markup. The area is an
 * `aria-live` region so the confirmation is announced.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { defaultFetch, fetchStatus, MEMBERS_PATH, SUBSCRIBE_PATH, type BillingFetch, type StatusView } from '../billing/api.js';
import { currentLanguage, t } from '../i18n/index.js';

export const SAVED_SEARCHES_ENDPOINT = '/api/saved-searches';
export const SAVED_SEARCHES_PAGE = `${MEMBERS_PATH}saved-searches/`;

/** Dependencies, replaceable in tests. */
export interface SaveSearchOptions {
  /** Defaults to the browser's `fetch`. */
  readonly fetchFn?: BillingFetch;
  /** The page language; defaults to the interface language. */
  readonly language?: string;
}

export interface SaveSearch {
  /** Show the right control for `query`; resolves when it is shown. */
  readonly show: (query: string) => Promise<void>;
}

type SaveResult = 'saved' | 'limit' | 'signed_out' | 'ended' | 'invalid' | 'failed';

/** Alerts are emailed in Swedish from a Swedish page and in English from every other. */
export function savedSearchLanguage(language: string): 'en' | 'sv' {
  return language === 'sv' ? 'sv' : 'en';
}

async function readError(response: Response): Promise<string | null> {
  try {
    const body = (await response.json()) as { error?: unknown } | null;
    return typeof body?.error === 'string' ? body.error : null;
  } catch {
    return null;
  }
}

/** Post one saved search and say what happened. Never throws. */
async function postSavedSearch(fetchFn: BillingFetch, query: string, language: 'en' | 'sv'): Promise<SaveResult> {
  let response: Response;
  try {
    response = await fetchFn(SAVED_SEARCHES_ENDPOINT, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, language }),
    });
  } catch {
    return 'failed';
  }
  if (response.ok) return 'saved';
  const error = await readError(response);
  if (response.status === 409) return 'limit';
  if (response.status === 401) return 'signed_out';
  if (response.status === 403 && error === 'subscription_ended') return 'ended';
  if (response.status === 400) return 'invalid';
  return 'failed';
}

function paragraph(text: string): HTMLParagraphElement {
  const element = document.createElement('p');
  element.textContent = text;
  return element;
}

function linkTo(href: string, text: string): HTMLParagraphElement {
  const element = document.createElement('p');
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.textContent = text;
  element.append(anchor);
  return element;
}

function button(text: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'rm-button';
  element.setAttribute('data-rm-save-search-button', '');
  element.textContent = text;
  element.addEventListener('click', onClick);
  return element;
}

/**
 * Add the save area after the search results (or the form) and wire it to
 * the form's submit. Returns `null` when the form has no search input.
 */
export function initSaveSearch(form: HTMLFormElement, options: SaveSearchOptions = {}): SaveSearch | null {
  const input = form.querySelector<HTMLInputElement>('input[type="search"]');
  if (!input) return null;
  const fetchFn = options.fetchFn ?? defaultFetch;
  const language = savedSearchLanguage(options.language ?? currentLanguage());

  const area = document.createElement('div');
  area.className = 'rm-save-search';
  area.setAttribute('data-rm-save-search', '');
  area.setAttribute('aria-live', 'polite');
  area.hidden = true;
  const results = form.parentElement?.querySelector('[data-rm-home-search-results]');
  (results ?? form).after(area);

  let status: Promise<StatusView> | null = null;
  let current = '';

  const render = (...children: Node[]): void => {
    area.replaceChildren(...children);
    area.hidden = children.length === 0;
  };

  const showResult = (result: SaveResult, query: string): void => {
    if (query !== current) return;
    if (result === 'saved') render(paragraph(t('alerts.save.saved')), linkTo(SAVED_SEARCHES_PAGE, t('alerts.links.savedSearches')));
    else if (result === 'limit') render(paragraph(t('alerts.save.limit')), linkTo(SAVED_SEARCHES_PAGE, t('alerts.links.savedSearches')));
    else if (result === 'signed_out') render(linkTo(SUBSCRIBE_PATH, t('alerts.save.signedOut')));
    else if (result === 'ended') render(paragraph(t('alerts.save.ended')), linkTo(SUBSCRIBE_PATH, t('alerts.links.renew')));
    else if (result === 'invalid') render(paragraph(t('alerts.save.invalid')));
    else render(paragraph(t('alerts.save.failed')), button(t('alerts.save.retry'), () => void save(query)));
  };

  const save = async (query: string): Promise<void> => {
    const pressed = area.querySelector<HTMLButtonElement>('button');
    if (pressed) {
      pressed.disabled = true;
      pressed.textContent = t('alerts.save.busy');
    }
    showResult(await postSavedSearch(fetchFn, query, language), query);
  };

  const show = async (raw: string): Promise<void> => {
    const query = raw.trim();
    current = query;
    if (query === '') {
      render();
      return;
    }
    status ??= fetchStatus(fetchFn);
    const view = await status;
    if (query !== current) return;
    if (view.kind === 'unavailable') render();
    else if (view.kind === 'signed_out') render(linkTo(SUBSCRIBE_PATH, t('alerts.save.signedOut')));
    else if (!view.active) render(paragraph(t('alerts.save.ended')), linkTo(SUBSCRIBE_PATH, t('alerts.links.renew')));
    else render(button(t('alerts.save.button'), () => void save(query)));
  };

  form.addEventListener('submit', () => {
    void show(input.value);
  });
  return { show };
}
