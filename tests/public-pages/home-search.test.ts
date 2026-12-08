/**
 * @module Tests/PublicPages/HomeSearch
 * @description The homepage search box and "This week" language switch in
 * the browser (U4, US2.4: AC2.4.2, AC2.4.3; US2.1). The markup is the
 * generator's own, so the tests drive the real homepage `<main>`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHomeMain, type HomeInput } from '../../scripts/generate-homepage/sections.js';
import { seatSplit } from '../../scripts/generate-homepage/seats.js';
import { initHome } from '../../src/browser/home/index.js';
import { SEARCH_INDEX_URL, fetchSearchIndex, initHomeSearch } from '../../src/browser/home/search.js';
import { showThisWeekFor } from '../../src/browser/home/this-week.js';
import type { SearchIndexFile } from '../../src/browser/shared/analytics/search.js';

const INPUT: HomeInput = {
  seats: seatSplit(new Map([['S', 107], ['M', 68], ['SD', 72], ['-', 102]])),
  term: '2022–2026',
  thisWeek: {
    en: { quietWeek: true, items: [{ title: 'Budget passes', summary: 'What changes.', date: '2026-06-11', href: 'news/a-en.html' }] },
    sv: { quietWeek: true, items: [{ title: 'Budgeten klubbad', summary: 'Vad som ändras.', date: '2026-06-11', href: 'news/a-sv.html' }] },
  },
};

const INDEX: SearchIndexFile = {
  version: 1,
  generatedAt: '2026-06-12T00:00:00Z',
  startDate: '2018-09-24',
  counts: { member: 1, vote: 1, document: 1 },
  entries: [
    { id: 'member:1', kind: 'member', title: 'Magdalena Andersson (S)', url: 'https://data.riksdagen.se/personlista/?iid=1&utformat=html', terms: ['magdalena', 'andersson', 's'], publishedOn: '2026-06-01' },
    { id: 'vote:A', kind: 'vote', title: 'FiU22 Finansiell stabilitet', url: 'https://data.riksdagen.se/votering/A/html', terms: ['fiu22', 'finansiell', 'stabilitet'], publishedOn: '2023-04-27' },
    { id: 'document:B', kind: 'document', title: '2024/25:FiU22 Finansiell stabilitet', url: 'https://data.riksdagen.se/dokument/B.html', terms: ['2024/25:fiu22', 'fiu22', 'finansiell'], publishedOn: '2025-03-01' },
  ],
};

function mount(): HTMLElement {
  document.body.innerHTML = renderHomeMain(INPUT);
  return document.body;
}

function search(root: HTMLElement, query: string): void {
  const input = root.querySelector<HTMLInputElement>('#rm-home-search-input')!;
  input.value = query;
  root.querySelector<HTMLFormElement>('form[data-rm-home-search]')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
}

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const results = (root: HTMLElement): HTMLElement => root.querySelector<HTMLElement>('[data-rm-home-search-results]')!;
const hrefs = (el: Element): string[] => [...el.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '');

describe('initHomeSearch', () => {
  type Warn = (message: string, error: unknown) => void;
  let warn: ReturnType<typeof vi.fn<Warn>>;
  beforeEach(() => { warn = vi.fn<Warn>(); });
  afterEach(() => { document.body.innerHTML = ''; });

  it('does not fetch the index on page load, and fetches it once on first focus', async () => {
    const root = mount();
    const fetchIndex = vi.fn(async () => INDEX);
    initHomeSearch(root, { fetchIndex, warn });
    expect(fetchIndex).not.toHaveBeenCalled();
    const input = root.querySelector<HTMLInputElement>('#rm-home-search-input')!;
    input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    search(root, 'andersson');
    await flush();
    expect(fetchIndex).toHaveBeenCalledTimes(1);
  });

  it('lists matching members, votes and documents as links, per kind', async () => {
    const root = mount();
    initHomeSearch(root, { fetchIndex: async () => INDEX, warn });
    search(root, 'FiU22');
    await flush();
    const out = results(root);
    expect([...out.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Votes', 'Documents']);
    expect(hrefs(out)).toEqual(['https://data.riksdagen.se/votering/A/html', 'https://data.riksdagen.se/dokument/B.html']);

    search(root, 'magdalena');
    await flush();
    expect([...results(root).querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Members']);
    expect(results(root).querySelector('a')?.textContent).toBe('Magdalena Andersson (S)');
  });

  it('says nothing matched and offers the dashboards and open data when nothing matches', async () => {
    const root = mount();
    initHomeSearch(root, { fetchIndex: async () => INDEX, warn });
    search(root, 'zzzz');
    await flush();
    const out = results(root);
    expect(out.querySelector('p')?.textContent).toMatch(/^Nothing matched your search/);
    expect(hrefs(out)).toEqual(['/dashboard/', 'https://data.riksdagen.se/']);
    expect([...out.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['Dashboards', 'Open data']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('shows the unavailable message with the same links when the index cannot be fetched, and warns once', async () => {
    const root = mount();
    initHomeSearch(root, { fetchIndex: async () => { throw new Error('HTTP 404'); }, warn });
    search(root, 'andersson');
    await flush();
    search(root, 'andersson');
    await flush();
    const out = results(root);
    expect(out.querySelector('p')?.textContent).toMatch(/^Search is not available right now/);
    expect(hrefs(out)).toEqual(['/dashboard/', 'https://data.riksdagen.se/']);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[1])).toContain('HTTP 404');
  });

  it('writes titles as text, never as markup', async () => {
    const root = mount();
    const hostile: SearchIndexFile = { ...INDEX, entries: [{ ...INDEX.entries[0]!, title: '<img src=x onerror=alert(1)>' }] };
    initHomeSearch(root, { fetchIndex: async () => hostile, warn });
    search(root, 'andersson');
    await flush();
    expect(results(root).querySelector('img')).toBeNull();
    expect(results(root).querySelector('a')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('ignores an empty query and returns null on a page without the search form', async () => {
    const root = mount();
    const fetchIndex = vi.fn(async () => INDEX);
    initHomeSearch(root, { fetchIndex, warn });
    search(root, '   ');
    await flush();
    expect(results(root).textContent).toBe('');
    document.body.innerHTML = '<main></main>';
    expect(initHomeSearch(document.body, { fetchIndex, warn })).toBeNull();
  });
});

describe('fetchSearchIndex', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('reads the index from the site and fails on a non-OK response, naming the status', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(INDEX), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    expect((await fetchSearchIndex()).entries).toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledWith(SEARCH_INDEX_URL);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    await expect(fetchSearchIndex()).rejects.toThrow('HTTP 404 for /data/search-index.json');
  });
});

describe('initHome', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('data-rm-lang');
  });

  it('shows the list for the interface language and wires the search box', () => {
    const root = mount();
    document.documentElement.setAttribute('data-rm-lang', 'sv');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    initHome(root);
    expect(root.querySelector<HTMLElement>('[data-rm-this-week="sv"]')?.hidden).toBe(false);
    expect(root.querySelector<HTMLElement>('[data-rm-this-week="en"]')?.hidden).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('does nothing on a page that is not the homepage', () => {
    document.body.innerHTML = '<main><div data-rm-this-week="en" hidden></div></main>';
    initHome(document.body);
    expect(document.querySelector<HTMLElement>('[data-rm-this-week="en"]')?.hidden).toBe(true);
  });
});

describe('showThisWeekFor', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('shows the Swedish list for Swedish and the English list for every other language', () => {
    const root = mount();
    const shown = (): string[] => [...root.querySelectorAll<HTMLElement>('[data-rm-this-week]')].filter((el) => !el.hidden).map((el) => el.dataset.rmThisWeek ?? '');
    expect(showThisWeekFor('sv', root)).toBe('sv');
    expect(shown()).toEqual(['sv']);
    expect(showThisWeekFor('ar', root)).toBe('en');
    expect(shown()).toEqual(['en']);
    expect(showThisWeekFor('en', root)).toBe('en');
    expect(shown()).toEqual(['en']);
  });

  it('points the step links to the Swedish lessons for Swedish', () => {
    const root = mount();
    showThisWeekFor('sv', root);
    const links = [...root.querySelectorAll<HTMLAnchorElement>('a[data-rm-lesson-sv]')];
    expect(links.length).toBe(5);
    for (const link of links) expect(link.getAttribute('href')).toMatch(/-sv\.html$/);
    showThisWeekFor('de', root);
    for (const link of links) expect(link.getAttribute('href')).toMatch(/-en\.html$/);
  });
});
