/**
 * @module Tests/PublicPages/HomepageRender
 * @description The Direction A homepage `<main>` and its generator
 * (U4, US2.1: AC2.1.1, AC2.1.2; US2.3: AC2.3.2; US2.5: AC2.5.1; US2.2).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, it, expect } from 'vitest';

import { HOME_END, HOME_START, generateHomepage, replaceHomeMain } from '../../scripts/generate-homepage/render.js';
import { renderHomeMain, type HomeInput } from '../../scripts/generate-homepage/sections.js';
import { seatSplit } from '../../scripts/generate-homepage/seats.js';
import { fixturePath, tempDir } from './fixtures.js';

const INPUT: HomeInput = {
  seats: seatSplit(new Map([['S', 106], ['M', 66], ['SD', 70], ['-', 9]])),
  term: '2022–2026',
  thisWeek: {
    en: { quietWeek: false, items: [
      { title: 'Budget passes', summary: 'What changes.', date: '2026-06-11', href: 'news/2026-06-11-evening-analysis-en.html' },
      { title: 'A Saturday session', summary: 'Why they met.', date: '2026-06-06', href: 'news/2026/06/2026-06-06-weekly-review-en.html' },
    ] },
    sv: { quietWeek: true, items: [
      { title: 'Budgeten klubbad', summary: 'Vad som ändras.', date: '2026-05-20', href: 'news/2026-05-20-evening-analysis-sv.html' },
    ] },
  },
};

function parse(html: string): Document {
  return new DOMParser().parseFromString(`<!DOCTYPE html><html><body>${html}</body></html>`, 'text/html');
}

const doc = parse(renderHomeMain(INPUT));
const text = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('renderHomeMain', () => {
  it('starts with one h1 about this week, then the sections in the agreed order', () => {
    const headings = [...doc.querySelectorAll('main h1, main h2')].map((h) => `${h.tagName} ${text(h)}`);
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(headings).toEqual([
      'H1 What Sweden\'s parliament decided this week',
      'H2 Seats by party 2022–2026',
      'H2 This week in the chamber',
      'H2 Check the record',
      'H2 How a bill becomes law',
      'H2 Deeper analysis, every week',
    ]);
    expect(doc.querySelector('main')?.id).toBe('main-content');
  });

  it('shows the hemicycle with its seat summary and a seat list that repeats the numbers', () => {
    const svg = doc.querySelector('svg.rm-hemicycle');
    expect(svg?.getAttribute('aria-labelledby')).toBe('rm-home-seats-summary');
    expect(doc.getElementById('rm-home-seats-summary')).not.toBeNull();
    const list = [...doc.querySelectorAll('.rm-seat-list li')].map(text);
    // U3: each row also gives the party's share of the chamber before its seats.
    expect(list).toContain('Social Democrats (S) 30.4% 106');
    expect(list).toContain('Vacant 28.1% 98');
    expect(text(doc.querySelector('.rm-home-seats h2'))).toContain('2022–2026');
  });

  it('gives each of the four steps an h3 that links to a lesson', () => {
    const steps = [...doc.querySelectorAll('.rm-home-steps h3')];
    expect(steps.map(text)).toEqual(['A bill or motion', 'Committee', 'Debate', 'Vote']);
    for (const h3 of steps) {
      expect(h3.querySelector('a')?.getAttribute('href')).toMatch(/^learn\/\d-[a-z0-9-]+-en\.html$/);
      expect(h3.querySelector('a')?.getAttribute('data-rm-lesson-sv')).toMatch(/^learn\/\d-[a-z0-9-]+-sv\.html$/);
    }
    expect(doc.querySelector('#rm-home-steps-title a')?.getAttribute('href')).toBe('learn/2-how-a-bill-becomes-law-en.html');
  });

  it('names no audience in any heading', () => {
    for (const h of doc.querySelectorAll('h1, h2, h3')) {
      expect(text(h)).not.toMatch(/journalist|researcher|citizen|voter|student|teacher|for (you|everyone)/i);
    }
  });

  it('links every "This week" item to its article, with the Swedish list hidden until chosen', () => {
    const en = doc.querySelector('[data-rm-this-week="en"]')!;
    const sv = doc.querySelector('[data-rm-this-week="sv"]')!;
    expect([...en.querySelectorAll('li a')].map((a) => a.getAttribute('href')))
      .toEqual(['news/2026-06-11-evening-analysis-en.html', 'news/2026/06/2026-06-06-weekly-review-en.html']);
    expect(en.querySelector('time')?.getAttribute('datetime')).toBe('2026-06-11');
    expect(en.hasAttribute('hidden')).toBe(false);
    expect(sv.hasAttribute('hidden')).toBe(true);
    expect(text(sv.querySelector('[data-i18n="home.thisWeek.quiet"]'))).toMatch(/no decisions this week/i);
    expect(en.querySelector('[data-i18n="home.thisWeek.quiet"]')).toBeNull();
  });

  it('has a labelled search form with the vote, dashboard and open-data links, and a subscription band', () => {
    const form = doc.querySelector('form[role="search"]')!;
    const input = form.querySelector('input[type="search"]')!;
    expect(form.querySelector(`label[for="${input.id}"]`)).not.toBeNull();
    const links = [...doc.querySelectorAll('.rm-home-search-links a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(expect.arrayContaining(['dashboard/index.html', 'open-data/index.html']));
    expect(doc.querySelector('.rm-home-subscribe a')?.getAttribute('href')).toMatch(/^subscribe\//);
    expect(doc.querySelector('.rm-home-subscribe [data-i18n="home.subscribe.price"]')?.textContent).toBe('€9 a month');
    expect(doc.querySelectorAll('[style]')).toHaveLength(0);
  });
});

describe('generateHomepage', () => {
  it('writes the main between the markers from the fixture data and keeps the rest of the page', () => {
    const dir = tempDir('home');
    const indexPath = join(dir, 'index.html');
    writeFileSync(indexPath, `<html><body><header>frame</header>\n${HOME_START}\n<main id="main-content">old</main>\n${HOME_END}\n<footer>frame</footer></body></html>`);
    const result = generateHomepage({
      indexPath,
      partySummaryCsv: fixturePath('party-summary.csv'),
      newsDir: fixturePath('news'),
      today: '2026-06-12',
    });
    const html = readFileSync(indexPath, 'utf8');
    expect(html).toContain('<header>frame</header>');
    expect(html).toContain('<footer>frame</footer>');
    expect(html).not.toContain('>old<');
    expect(result.seats.filled).toBe(349);
    expect(result.quietWeek).toEqual({ en: false, sv: false });
    expect(html).toContain('href="news/2026-06-10-evening-analysis-en.html"');
    expect(html).toContain('href="news/2026/06/2026-06-08-weekly-review-en.html"');
    expect(html).not.toContain('2026-06-11-propositions-en.html');
  });

  it('fails naming the file when the markers are missing', () => {
    expect(() => replaceHomeMain('<html></html>', '<main></main>', 'site/index.html')).toThrow('site/index.html');
  });
});
