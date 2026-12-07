/**
 * @module Tests/PublicPages/HomepageLayout
 * @description The Direction A homepage layout (U3, US1.6 AC1.6.1, FR3.1,
 * FR5.1): a plain top section with the headline and one sentence, the
 * sections on one page width and one card grid, headings in order, every
 * browser hook kept (`homepage-hooks.json`), and a `data-testid` on every
 * interactive element.
 *
 * The input is built from the fixtures in `tests/fixtures/public-pages/`
 * with a fixed `today`, so the markup is the same on every run.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { describe, it, expect } from 'vitest';

import { scanNewsArticles } from '../../scripts/generate-news-indexes/helpers/path-utils.js';
import { renderHomeMain, type HomeInput } from '../../scripts/generate-homepage/sections.js';
import { seatSplit, seatsFromPartyRows } from '../../scripts/generate-homepage/seats.js';
import { thisWeekByLanguage } from '../../scripts/generate-homepage/this-week.js';
import { fixturePath, loadCsvFixture } from './fixtures.js';
import hooks from './homepage-hooks.json' with { type: 'json' };

const TODAY = '2026-06-12';

const FIXTURE_INPUT: HomeInput = {
  seats: seatSplit(seatsFromPartyRows(loadCsvFixture('party-summary.csv'))),
  term: '2022–2026',
  thisWeek: thisWeekByLanguage(scanNewsArticles(fixturePath('news')), TODAY),
};

/** The data-dependent texts: a quiet week, no articles, vacant seats and independents. */
const EDGE_INPUT: HomeInput = {
  seats: seatSplit(new Map([['S', 100], ['SD', 70], ['-', 9]])),
  term: '2022–2026',
  thisWeek: {
    en: { quietWeek: true, items: [{ title: 'Budget passes', summary: 'What changes.', date: '2026-05-20', href: 'news/2026-05-20-evening-analysis-en.html' }] },
    sv: { quietWeek: false, items: [] },
  },
};

/** Grid classes in `styles/foundation/layout.css` other than the one card grid. */
const OTHER_GRID_CLASSES = [
  'rm-dashboard-tiles', 'rm-steps', 'dashboard-tile-grid', 'dashboard-grid', 'metrics-grid', 'committee-grid',
  'scenarios-grid', 'predictions-grid', 'cards', 'policy-grid', 'pi-grid', 'rm-reader-guide-grid',
];

function parse(html: string): Document {
  return new DOMParser().parseFromString(`<!DOCTYPE html><html><body>${html}</body></html>`, 'text/html');
}

const doc = parse(renderHomeMain(FIXTURE_INPUT));
const main = doc.querySelector('main')!;
const sections = [...main.querySelectorAll('section')];
const text = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('homepage top section (AC1.6.1, FR3.1)', () => {
  it('holds only the h1 and one lead sentence, and the seats come next', () => {
    const top = sections[0]!;
    const children = [...top.children];
    expect(children.map((el) => el.tagName)).toEqual(['H1', 'P']);
    expect(children[0]!.id).toBe('rm-home-title');
    expect(text(children[1]!).split(/(?<=[.!?])\s+/)).toHaveLength(1);
    expect(top.querySelector('svg, figure, ul, ol, form')).toBeNull();
    expect(main.firstElementChild).toBe(top);
    expect(sections[1]!.querySelector('svg.rm-hemicycle')).not.toBeNull();
  });

  it('has no banner image, gradient or inline style', () => {
    const top = sections[0]!;
    expect(top.querySelectorAll('picture, img, .hero-banner, [class*="gradient"], [style]')).toHaveLength(0);
    expect(top.getAttribute('style')).toBeNull();
    expect(top.className).not.toMatch(/gradient|banner/);
  });
});

describe('homepage hooks (FR5.1)', () => {
  it('keeps every hook the browser code needs, each id and single hook exactly once', () => {
    const count = (d: Document, selector: string): number => d.querySelectorAll(selector).length;
    const counts = (d: Document, selectors: readonly string[]): Record<string, number> =>
      Object.fromEntries(selectors.map((s) => [s, count(d, s)]));
    expect(counts(doc, hooks.ids.map((id) => `#${id}`))).toEqual(Object.fromEntries(hooks.ids.map((id) => [`#${id}`, 1])));
    expect(counts(doc, hooks.once)).toEqual(Object.fromEntries(hooks.once.map((s) => [s, 1])));
    expect(hooks.atLeastOnce.filter((s) => count(doc, s) < 1)).toEqual([]);
    expect(hooks.i18nKeys.filter((key) => count(doc, `[data-i18n="${key}"]`) < 1)).toEqual([]);
    const edge = parse(renderHomeMain(EDGE_INPUT));
    const whenKeys = Object.values(hooks.i18nKeysWhen).flat();
    expect(whenKeys.filter((key) => count(edge, `[data-i18n="${key}"]`) < 1)).toEqual([]);
    const form = doc.querySelector(hooks.saveSearch.form)!;
    expect(form.querySelector(hooks.saveSearch.input)).not.toBeNull();
    expect(form.parentElement?.querySelector(`:scope > ${hooks.saveSearch.resultsSiblingOfForm}`)).not.toBeNull();
  });
});

describe('homepage width and grid (FR1.2, FR1.3)', () => {
  it('puts every section on the one page width wrapper, and no section sets its own width', () => {
    const offWidth = sections.filter((s) => !s.classList.contains('rm-wrap') && !s.parentElement?.closest('.rm-wrap') && !s.querySelector(':scope > .rm-wrap'));
    expect(offWidth.map((s) => s.className)).toEqual([]);
    expect(main.querySelectorAll('.rm-wrap .rm-wrap')).toHaveLength(0);
    expect(main.querySelectorAll('[style], [width]:not(svg *):not(svg)')).toHaveLength(0);
    const widthClasses = [...main.querySelectorAll('[class]')].flatMap((el) => [...el.classList]).filter((c) => /width|container|narrow|wide/.test(c));
    expect(widthClasses).toEqual([]);
    expect(main.querySelector('section.rm-home-seats.rm-wrap')).not.toBeNull();
  });

  it('lays the steps out on the card grid and uses no other grid class', () => {
    const steps = main.querySelector('.rm-home-steps ol')!;
    expect(steps.classList.contains('rm-card-grid')).toBe(true);
    expect(steps.children).toHaveLength(4);
    const others = OTHER_GRID_CLASSES.filter((c) => main.querySelector(`.${c}`));
    expect(others).toEqual([]);
  });
});

describe('homepage headings and test hooks (NFR2)', () => {
  it('goes from one h1 to an h2 per section, with no skipped level', () => {
    const levels = [...main.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1]));
    expect(levels[0]).toBe(1);
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    levels.forEach((level, i) => {
      if (i > 0) expect(level - levels[i - 1]!).toBeLessThanOrEqual(1);
    });
    for (const section of sections.slice(1)) {
      expect(section.querySelector('h1, h2, h3')?.tagName, section.className).toBe('H2');
    }
    expect(text(main.querySelector('.rm-home-seats h2'))).toContain('2022–2026');
  });

  it('gives every link, button and field a stable data-testid', () => {
    const missing = [...main.querySelectorAll('a, button, input, select, textarea')]
      .filter((el) => !el.getAttribute('data-testid'))
      .map((el) => el.outerHTML.slice(0, 80));
    expect(missing).toEqual([]);
    const ids = ['home-search-input', 'home-search-submit-button', 'home-subscribe-button', 'home-week-all-news-link', 'home-steps-title-link'];
    for (const id of ids) expect(main.querySelectorAll(`[data-testid="${id}"]`), id).toHaveLength(1);
    expect(main.querySelectorAll('.rm-home-steps h3 a[data-testid^="home-step-"]')).toHaveLength(4);
    const weekLinks = main.querySelectorAll('[data-rm-this-week] a[data-testid="home-week-item-link"]');
    expect(weekLinks.length).toBe(main.querySelectorAll('[data-rm-this-week] li a').length);
    for (const testid of [...main.querySelectorAll('[data-testid]')].map((el) => el.getAttribute('data-testid')!)) {
      expect(testid).toMatch(/^home-[a-z0-9-]+$/);
    }
  });
});
