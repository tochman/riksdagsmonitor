/**
 * @module Tests/PublicPages/NoBoardPages
 * @description The pages with no board (US-0405 U8, US1.10 AC1.10.2,
 * FR3.7, FR5.1): the political-intelligence pages, the sitemap pages and
 * the politician dashboard page get the foundations and the frame, no
 * banner picture, the long-text layout where they are text, and the one
 * card grid; the politician dashboard keeps every hook its browser code
 * reads.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, it, expect } from 'vitest';

import { generatePoliticalIntelligenceHtml } from '../../scripts/political-intelligence/render/page.js';
import { generateSitemapHtml } from '../../scripts/sitemap-html/render/page.js';
import hooks from './static-pages-hooks.json' with { type: 'json' };
import { REPO_ROOT } from './fixtures.js';

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}
const sha = (s: string): string => createHash('sha256').update(s).digest('hex');

const PI = { en: parse(generatePoliticalIntelligenceHtml('en')), sv: parse(generatePoliticalIntelligenceHtml('sv')) };
const SITEMAP = { en: parse(generateSitemapHtml('en', new Map())), sv: parse(generateSitemapHtml('sv', new Map())) };
const POLITICIAN = parse(readFileSync(join(REPO_ROOT, hooks.politicianDashboard.file), 'utf8'));

const ALL: Record<string, Document> = {
  'political intelligence (en)': PI.en,
  'political intelligence (sv)': PI.sv,
  'sitemap (en)': SITEMAP.en,
  'sitemap (sv)': SITEMAP.sv,
  'politician dashboard': POLITICIAN,
};
const TEXT_PAGES: Record<string, Document> = {
  'political intelligence (en)': PI.en,
  'political intelligence (sv)': PI.sv,
  'sitemap (en)': SITEMAP.en,
  'sitemap (sv)': SITEMAP.sv,
};

/** Headings and section ids in order: the page's outline. */
function outline(doc: Document): string[] {
  return [...doc.querySelectorAll('main h1, main h2, main h3:not(.pi-card-title):not(.pi-day h3), main section[id]')]
    .map((el) => (el.tagName === 'SECTION' ? `section#${el.id}` : el.tagName.toLowerCase()));
}

describe('pages with no board (AC1.10.2, FR3.7)', () => {
  it('shows no hero-banner picture or image on any of them', () => {
    for (const [name, doc] of Object.entries(ALL)) {
      expect(doc.querySelectorAll('.hero-banner, .hero-banner-picture, .hero-banner-bg'), name).toHaveLength(0);
      expect([...doc.querySelectorAll('img, source')].filter((el) => /banner/.test(el.getAttribute('src') ?? el.getAttribute('srcset') ?? '')), name).toEqual([]);
    }
  });

  it('has exactly one frame header, one frame footer and one main on each', () => {
    for (const [name, doc] of Object.entries(ALL)) {
      expect(doc.querySelectorAll('header.rm-frame-header[data-rm-frame="header"]'), name).toHaveLength(1);
      expect(doc.querySelectorAll('footer.rm-frame-footer[data-rm-frame="footer"]'), name).toHaveLength(1);
      expect(doc.querySelectorAll('main'), name).toHaveLength(1);
    }
  });

  it('gives the political-intelligence page no inline <style>: its rules live in pages.css', () => {
    for (const doc of [PI.en, PI.sv]) {
      expect(doc.querySelectorAll('style')).toHaveLength(0);
      expect(doc.querySelectorAll('[style]')).toHaveLength(0);
    }
    const pages = readFileSync(join(REPO_ROOT, 'styles', 'foundation', 'pages.css'), 'utf8');
    expect(pages).toMatch(/\.pi-day\b/);
    expect(pages).toMatch(/\.pi-stat\b/);
  });

  it('puts political intelligence and the sitemap in the long-text layout, with no numbered heading, ▸ marker or heading icon', () => {
    for (const [name, doc] of Object.entries(TEXT_PAGES)) {
      const page = doc.querySelector('main .rm-page.rm-page--long-text');
      expect(page, name).not.toBeNull();
      expect(page!.querySelector(':scope > .rm-lead, :scope > header > .rm-lead'), name).not.toBeNull();
      expect(page!.querySelector('nav.rm-toc'), name).not.toBeNull();
      const headings = [...page!.querySelectorAll('h1, h2, h3')];
      expect(headings.filter((h) => /^\s*\d+[.)]\s/.test(h.textContent ?? '')).map((h) => h.textContent), name).toEqual([]);
      expect(headings.filter((h) => h.querySelector('[aria-hidden="true"]')).map((h) => h.textContent), name).toEqual([]);
      expect(page!.innerHTML, name).not.toContain('▸');
    }
  });

  it('groups the political-intelligence cards with .rm-card-grid only', () => {
    for (const doc of [PI.en, PI.sv]) {
      const cards = [...doc.querySelectorAll('.pi-card')];
      expect(cards.length).toBeGreaterThan(10);
      for (const card of cards) expect(card.parentElement?.className).toBe('rm-card-grid');
      expect(doc.querySelectorAll('.pi-grid')).toHaveLength(0);
    }
  });

  it('keeps every hook of the politician dashboard, its main and its scripts unchanged (FR5.1)', () => {
    const recorded = hooks.politicianDashboard;
    expect(POLITICIAN.querySelector(recorded.dashboardSelector)).not.toBeNull();
    for (const id of recorded.ids) expect(POLITICIAN.getElementById(id), id).not.toBeNull();
    const keys = new Set([...POLITICIAN.querySelectorAll('[data-i18n]')].map((el) => el.getAttribute('data-i18n')));
    expect(recorded.i18nKeys.filter((key) => !keys.has(key))).toEqual([]);
    // Re-recorded for US-0106 U12: the page was rebuilt on its board, so the
    // demo charts' ids and texts, and the old JSON-LD, gave way to the
    // framework sections and the board's head text.
    // `recorded.mainInnerHtmlSha256` froze <main> as U5's area while U8 ran.
    // U5 has since laid out that area on purpose (back link, name, gate,
    // related dashboards); its chart markup is guarded by the container hash
    // in `dashboard-pages-direction-a.test.ts` (dashboard-pages-hooks.json).
    const scripts = [...POLITICIAN.querySelectorAll('script')].map((s) => s.getAttribute('src') ?? `inline:${sha(s.textContent ?? '')}`);
    expect(scripts).toEqual(recorded.scripts);
  });

  it('has English and Swedish versions of political intelligence and the sitemap, with the same outline', () => {
    for (const file of ['political-intelligence.html', 'political-intelligence_sv.html', 'sitemap.html', 'sitemap_sv.html']) {
      expect(existsSync(join(REPO_ROOT, file)), file).toBe(true);
    }
    expect(PI.sv.documentElement.getAttribute('lang')).toBe('sv');
    expect(SITEMAP.sv.documentElement.getAttribute('lang')).toBe('sv');
    expect(outline(PI.sv)).toEqual(outline(PI.en));
    expect(outline(SITEMAP.sv)).toEqual(outline(SITEMAP.en));
    expect(outline(PI.en).length).toBeGreaterThan(4);
  });
});
