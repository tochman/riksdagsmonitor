/**
 * @module Home/Search
 * @description The homepage search box (HomePage, U4, US2.4). The search
 * index (`/data/search-index.json`, built by `scripts/build-search-index.ts`)
 * is fetched on the first focus or submit, never on page load, and only
 * once. Queries run through U3's {@link matchQuery}; results are listed per
 * kind as links (AC2.4.2). With no match, or when the index cannot be
 * fetched, the box says so and offers {@link SEARCH_FALLBACK_LINKS}
 * (AC2.4.3).
 *
 * Labels come from hidden `[data-rm-search-text]` spans in the page, which
 * the translation layer has already translated, so this module holds no
 * text of its own. Results are built with DOM APIs (`textContent`), never
 * as markup. U7's "Save this search" button ({@link initSaveSearch}) is
 * mounted under the results.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  SEARCH_FALLBACK_LINKS,
  matchQuery,
  type SearchFallbackLink,
  type SearchIndexFile,
  type SearchKind,
} from '../shared/analytics/search.js';
import { initSaveSearch, type SaveSearchOptions } from './save-search.js';

/** Where the build puts the search index (`postbuild` copies it to `dist/data/`). */
export const SEARCH_INDEX_URL = '/data/search-index.json';

const KINDS: readonly SearchKind[] = ['member', 'vote', 'document'];

/** Dependencies, replaceable in tests. */
export interface HomeSearchOptions {
  /** Load the index; defaults to fetching {@link SEARCH_INDEX_URL}. */
  readonly fetchIndex?: () => Promise<SearchIndexFile>;
  /** Report a failed load; defaults to `console.warn`. */
  readonly warn?: (message: string, error: unknown) => void;
  /** Options for U7's "Save this search" button under the results. */
  readonly saveSearch?: SaveSearchOptions;
}

/** The wired search box. */
export interface HomeSearch {
  /** Run a query and show its results; resolves when they are shown. */
  readonly run: (query: string) => Promise<void>;
}

/** Fetch the search index, failing on any non-OK response. */
export async function fetchSearchIndex(url: string = SEARCH_INDEX_URL): Promise<SearchIndexFile> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return (await response.json()) as SearchIndexFile;
}

function label(root: ParentNode, key: string): string {
  return root.querySelector(`[data-rm-search-text="${key}"]`)?.textContent?.trim() ?? key;
}

function linkItem(href: string, text: string): HTMLLIElement {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = href;
  link.textContent = text;
  item.append(link);
  return item;
}

function fallback(root: ParentNode, messageKey: string, links: readonly SearchFallbackLink[]): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const message = document.createElement('p');
  message.textContent = label(root, messageKey);
  const list = document.createElement('ul');
  for (const link of links) list.append(linkItem(link.url, label(root, link.key)));
  fragment.append(message, list);
  return fragment;
}

/**
 * Wire the search form inside `root`. Returns `null` when the page has no
 * homepage search form.
 */
export function initHomeSearch(root: ParentNode = document, options: HomeSearchOptions = {}): HomeSearch | null {
  const form = root.querySelector<HTMLFormElement>('form[data-rm-home-search]');
  const output = root.querySelector<HTMLElement>('[data-rm-home-search-results]');
  const input = form?.querySelector<HTMLInputElement>('input[type="search"]');
  if (!form || !output || !input) return null;

  const fetchIndex = options.fetchIndex ?? (() => fetchSearchIndex());
  const warn = options.warn ?? ((message: string, error: unknown) => console.warn(message, error));
  let loading: Promise<SearchIndexFile | null> | null = null;

  const load = (): Promise<SearchIndexFile | null> => {
    loading ??= fetchIndex().catch((error: unknown) => {
      warn('Homepage search: the search index could not be loaded', error);
      return null;
    });
    return loading;
  };

  const run = async (query: string): Promise<void> => {
    if (query.trim() === '') {
      output.replaceChildren();
      return;
    }
    const index = await load();
    if (!index) {
      output.replaceChildren(fallback(root, 'unavailable', SEARCH_FALLBACK_LINKS));
      return;
    }
    const result = matchQuery(index, query);
    if (result.noMatches) {
      output.replaceChildren(fallback(root, 'noMatch', result.fallbackLinks));
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const kind of KINDS) {
      const entries = result.byKind[kind];
      if (entries.length === 0) continue;
      const heading = document.createElement('h3');
      heading.textContent = label(root, kind);
      const list = document.createElement('ul');
      for (const entry of entries) list.append(linkItem(entry.url, entry.title));
      fragment.append(heading, list);
    }
    output.replaceChildren(fragment);
  };

  form.addEventListener('focusin', () => { void load(); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void run(input.value);
  });
  initSaveSearch(form, options.saveSearch);
  return { run };
}
