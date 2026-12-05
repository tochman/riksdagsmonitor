/**
 * @module Tests/PublicPages/NewsList
 * @description The news list (`news/index.html`), with its inline script run
 * in happy-dom for the interface language under test
 * (U4, US3.1: AC3.1.1–AC3.1.3; US3.2: AC3.2.1, AC3.2.2).
 */
import { beforeEach, describe, it, expect } from 'vitest';

import { generateIndexHTML } from '../../scripts/generate-news-indexes/template.js';
import type { ArticleTypeValue, NewsArticleMetadata } from '../../scripts/generate-news-indexes/types.js';

function article(lang: 'en' | 'sv', slug: string, date: string, type: ArticleTypeValue): NewsArticleMetadata {
  return {
    title: `${lang} headline ${slug}`,
    description: `${lang} summary ${slug}`,
    date,
    type,
    slug: `${slug}-${lang}.html`,
    lang,
    topics: ['parliament'],
    tags: [],
    availableLanguages: [lang],
  };
}

const ARTICLES = [
  article('en', 'a', '2026-06-10', 'analysis'),
  article('en', 'b', '2026-06-12', 'retrospective'),
  article('en', 'c', '2026-06-01', 'prospective'),
  article('sv', 'd', '2026-06-11', 'analysis'),
  article('sv', 'e', '2026-06-09', 'retrospective'),
];
const HTML = generateIndexHTML(ARTICLES);
const BODY = HTML.slice(HTML.indexOf('<body'), HTML.lastIndexOf('</body>')).replace(/^<body[^>]*>/, '');
const SCRIPT = [...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!).find((s) => s.includes('ALL_ARTICLES'))!;

/** Load the list in an interface language and run its inline script. */
function load(lang: string): void {
  window.history.replaceState(null, '', '/news/');
  document.documentElement.setAttribute('data-rm-lang', lang);
  document.body.innerHTML = BODY;
  new Function(SCRIPT)();
}

const cards = (): Element[] => [...document.querySelectorAll('#articles-grid .article-card')];
const text = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('news list', () => {
  it('shows the articles in the interface language, newest first, each with date, kind, headline and summary', () => {
    load('sv');
    expect(cards().map((c) => c.querySelector('.article-title a')?.getAttribute('href'))).toEqual(['d-sv.html', 'e-sv.html']);
    const first = cards()[0]!;
    expect(first.querySelector('time')?.getAttribute('datetime')).toBe('2026-06-11');
    expect(text(first.querySelector('.article-type'))).not.toBe('');
    expect(text(first.querySelector('.article-title'))).toBe('sv headline d');
    expect(text(first.querySelector('.article-excerpt'))).toBe('sv summary d');
    expect(document.getElementById('articles-grid')?.tagName).toBe('OL');
  });

  it('offers a checkbox per kind with its count in the interface language', () => {
    expect(HTML).toMatch(/<input type="checkbox" name="kind" value="analysis"/);
    load('sv');
    const count = (kind: string): string => text(document.querySelector(`[data-rm-kind-count="${kind}"]`));
    expect(count('analysis')).toBe('(1)');
    expect(count('retrospective')).toBe('(1)');
    expect(count('prospective')).toBe('(0)');
  });

  it('shows only the chosen kinds when a kind is ticked', () => {
    load('en');
    const box = document.querySelector<HTMLInputElement>('input[name="kind"][value="retrospective"]')!;
    box.checked = true;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    expect(cards().map((c) => c.getAttribute('data-type'))).toEqual(['retrospective']);
  });

  it('shows the empty state for a language without articles, linking to English and Swedish with their counts', () => {
    load('ja');
    const empty = document.getElementById('no-articles')!;
    expect(empty.hidden).toBe(false);
    expect(cards()).toHaveLength(0);
    const links = [...empty.querySelectorAll('a')].map((a) => `${a.getAttribute('href')} ${text(a)}`);
    expect(links).toEqual(['?lang=en Show English articles (3)', '?lang=sv Show Swedish articles (2)']);
  });

  it('says nothing matched and offers "Clear search", which brings the list back', async () => {
    load('en');
    const search = document.getElementById('search-input') as HTMLInputElement;
    search.value = 'no such headline';
    search.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 350));
    const noResults = document.getElementById('no-results')!;
    expect(noResults.hidden).toBe(false);
    const clear = noResults.querySelector('button')!;
    expect(text(clear)).toBe('Clear search');
    clear.click();
    expect(search.value).toBe('');
    expect(cards()).toHaveLength(3);
    expect(noResults.hidden).toBe(true);
  });

  it('keeps topic and sort under "More filters" and uses no inline styles', () => {
    load('en');
    const more = document.querySelector('details.rm-more-filters')!;
    expect(text(more.querySelector('summary'))).toBe('More filters');
    expect(more.querySelector('#filter-topic')).not.toBeNull();
    expect(more.querySelector('#filter-sort')).not.toBeNull();
    expect(BODY).not.toMatch(/\sstyle="/);
  });

  it('puts the list and its filter panel in a two-column layout, the panel after the list so it stacks below on phones (AC1.7.3)', () => {
    load('en');
    const layout = document.querySelector('.rm-with-panel.rm-news-layout')!;
    expect(layout).not.toBeNull();
    const [first, second] = [...layout.children];
    expect(first?.querySelector('#articles-grid')).not.toBeNull();
    expect(second?.matches('aside.rm-news-filters')).toBe(true);
    expect(second?.getAttribute('aria-label')).toBe('Filters');
    expect(second?.querySelector('#filter-kinds')).not.toBeNull();
  });
});
