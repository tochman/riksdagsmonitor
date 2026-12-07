/**
 * @file tests/design-foundation/normalize-older-news.test.ts
 * @description The older news pages get the Direction A frame (US-0405 U2,
 * FR2.5, ADR-003, AC1.7.3 frame part): the normaliser swaps their old
 * header, top navigation and site footer for the frame header and footer,
 * and leaves the article body byte-identical.
 *
 * The three fixtures under `tests/fixtures/older-news/` are trimmed copies
 * of real older pages: an English page with the banner header, a Swedish
 * page with an authored byline footer after the site footer, and a page
 * with no `<header>` chrome at all. The body check uses the independent
 * oracle in `older-news-body.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { normalizeOlderNewsPage } from '../../scripts/normalize-static-html-chrome/news/older-frame.js';
import { bodyHash, framedNewsBody, olderNewsBody } from './older-news-body.js';

const ROOT = path.resolve(__dirname, '../..');
const FIXTURES = path.join(ROOT, 'tests/fixtures/older-news');

interface Fixture {
  readonly file: string;
  /** The site path the fixture stands for. */
  readonly rel: string;
  readonly lang: 'en' | 'sv';
}

const PAGES: readonly Fixture[] = [
  { file: '2026-03-03-ai-facial-recognition-police-en.html', rel: 'news/2026-03-03-ai-facial-recognition-police-en.html', lang: 'en' },
  { file: '2026-04-10-evening-analysis-sv.html', rel: 'news/2026-04-10-evening-analysis-sv.html', lang: 'sv' },
  { file: '2026-05-04-realtime-pulse_sv-no-header.html', rel: 'news/2026-05-04-realtime-pulse_sv.html', lang: 'sv' },
];

/** The sibling language files that exist next to the fixtures on the real site. */
const SIBLINGS = new Set([
  'news/2026-03-03-ai-facial-recognition-police-en.html',
  'news/2026-03-03-ai-facial-recognition-police-sv.html',
  'news/2026-04-10-evening-analysis-en.html',
  'news/2026-04-10-evening-analysis-sv.html',
  'news/2026-05-04-realtime-pulse.html',
  'news/2026-05-04-realtime-pulse_sv.html',
]);
const exists = (rel: string): boolean => SIBLINGS.has(rel);

const read = (file: string): string => readFileSync(path.join(FIXTURES, file), 'utf8');
const normalise = (p: Fixture, html = read(p.file)): string => normalizeOlderNewsPage(html, p.rel, exists);
const parse = (html: string): Document => new DOMParser().parseFromString(html, 'text/html');
const head = (html: string): string => html.slice(0, html.indexOf('</head>'));

describe('older news pages get the frame (FR2.5, ADR-003)', () => {
  it.each(PAGES)('$file: has one frame header and one frame footer in the page language, with its own language files linked', (p) => {
    const doc = parse(normalise(p));
    expect(doc.querySelectorAll('[data-rm-frame="header"]')).toHaveLength(1);
    expect(doc.querySelectorAll('[data-rm-frame="footer"]')).toHaveLength(1);
    const tagline = doc.querySelector('[data-i18n="frame.tagline"]')?.textContent;
    expect(tagline).toBe(p.lang === 'sv' ? 'Sveriges riksdag, förklarad. Öppen källkod.' : "Sweden's parliament, explained. Open source.");
    const sv = doc.querySelector('nav.rm-frame-languages a[hreflang="sv"]')?.getAttribute('href');
    const en = doc.querySelector('nav.rm-frame-languages a[hreflang="en"]')?.getAttribute('href');
    const enSibling = p.rel.endsWith('_sv.html') ? p.rel.replace(/_sv\.html$/, '.html') : p.rel.replace(/-(en|sv)\.html$/, '-en.html');
    const svSibling = p.rel.endsWith('_sv.html') ? p.rel : p.rel.replace(/-(en|sv)\.html$/, '-sv.html');
    expect(en).toBe(`../${enSibling}`);
    expect(sv).toBe(`../${svSibling}`);
  });

  it.each(PAGES)('$file: the old banner header, top navigation, language switcher and site footer are gone', (p) => {
    const out = normalise(p);
    const doc = parse(out);
    expect(doc.querySelector('header[role="banner"]:not([data-rm-frame])')).toBeNull();
    // The frame's own switch keeps id="theme-toggle"; the old one had class theme-toggle-btn.
    expect(doc.querySelector('.nav-links, .theme-toggle-btn, .rm-header-cta')).toBeNull();
    expect(doc.querySelectorAll('#theme-toggle')).toHaveLength(1);
    expect(doc.querySelector('.article-top-nav, nav.language-switcher, a.skip-link')).toBeNull();
    expect(doc.querySelector('[data-rm-static-footer], footer .footer-content')).toBeNull();
    expect(doc.querySelectorAll('footer[role="contentinfo"]:not([data-rm-frame])').length)
      .toBe(Array.from(parse(read(p.file)).querySelectorAll('footer[role="contentinfo"]')).filter((f) => !f.querySelector('.footer-content')).length);
  });

  it.each(PAGES)('$file: the skip link is the first focusable element and targets the page main, which has the id', (p) => {
    const doc = parse(normalise(p));
    const first = doc.querySelector('body a[href], body button');
    expect(first?.classList.contains('rm-skip-link')).toBe(true);
    const target = first!.getAttribute('href')!;
    expect(target).toMatch(/^#[\w-]+$/);
    const main = doc.getElementById(target.slice(1));
    expect(main?.tagName).toBe('MAIN');
    expect(doc.querySelectorAll('main')).toHaveLength(1);
  });

  it.each(PAGES)('$file: the article body between the frame header and footer is byte-identical', (p) => {
    const before = read(p.file);
    expect(bodyHash(framedNewsBody(normalise(p, before)))).toBe(bodyHash(olderNewsBody(before)));
  });

  it.each(PAGES)('$file: the head, metadata and JSON-LD are unchanged', (p) => {
    const before = read(p.file);
    expect(head(normalise(p, before))).toBe(head(before));
  });

  it.each(PAGES)('$file: running the normaliser twice gives the same bytes', (p) => {
    const once = normalise(p);
    expect(normalise(p, once)).toBe(once);
  });

  it('leaves a page that already has the frame byte-identical', () => {
    const rel = 'news/2026-04-20-evening-analysis-en.html';
    const framed = readFileSync(path.join(ROOT, rel), 'utf8');
    expect(framed).toContain('data-rm-frame="footer"');
    expect(normalizeOlderNewsPage(framed, rel, exists)).toBe(framed);
  });
});

describe('the real older news pages against the Step 1 baseline (AC1.7.3)', () => {
  const baseline = JSON.parse(readFileSync(path.join(__dirname, 'older-news-baseline.json'), 'utf8')) as {
    readonly count: number;
    readonly pages: Readonly<Record<string, string>>;
  };

  it('every recorded page now has the frame and the same article body hash', () => {
    const pages = Object.entries(baseline.pages);
    expect(pages).toHaveLength(baseline.count);
    const unframed: string[] = [];
    const changed: string[] = [];
    for (const [rel, hash] of pages) {
      const html = readFileSync(path.join(ROOT, rel), 'utf8');
      if (!html.includes('data-rm-frame="header"') || !html.includes('data-rm-frame="footer"')) unframed.push(rel);
      else if (bodyHash(framedNewsBody(html)) !== hash) changed.push(rel);
    }
    expect(unframed).toEqual([]);
    expect(changed).toEqual([]);
  });
});

describe('older news page normaliser errors', () => {
  it('fails loudly when the page has no <body>', () => {
    expect(() => normalizeOlderNewsPage('<html><head></head></html>', 'news/x-en.html', exists)).toThrow(/news\/x-en\.html.*<body>/);
  });

  it('fails loudly when the language cannot be told from the file name', () => {
    expect(() => normalizeOlderNewsPage(read(PAGES[0]!.file), 'news/x-de.html', exists)).toThrow(/news\/x-de\.html.*language/);
  });
});
