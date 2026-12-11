/**
 * @module Tests/PublicPages/DashboardPagesDirectionA
 * @description The Direction A dashboard pages (US-0405 U5, US1.8 AC1.8.2,
 * ADR-002, ADR-006, FR5.1): the 13 `dashboards/` pages and
 * `politician-dashboard.html` share one layout, with a back link, the name
 * as the only h1, a summary, the dashboard area and then related dashboards
 * on the card grid. No page has a banner. The 10 subscriber pages carry U6's
 * gate markup around the dashboard area, keeping the name, summary and
 * "What you get" visible in the HTML. The 4 free pages carry no gate. Every
 * hook recorded in Step 1 is still there, and the chart markup is unchanged.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { tierOf } from '../../src/browser/dashboards/access-policy.js';
import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import hooks from './dashboard-pages-hooks.json' with { type: 'json' };
import { REPO_ROOT } from './fixtures.js';

interface PageHooks {
  readonly file: string;
  readonly slug: string;
  readonly frameworkId: string;
  readonly containerId: string;
  readonly canvasIds: readonly string[];
  readonly csvLinks: readonly string[];
  readonly i18nKeys: readonly string[];
  readonly scripts: readonly string[];
  readonly containerHash: string;
}

const PAGES: readonly PageHooks[] = hooks.pages;
const GATE_PARTS = ['heading', 'status', 'notice', 'sign-in', 'dashboard', 'free'] as const;

const sha = (s: string): string => createHash('sha256').update(s).digest('hex');
const camel = (slug: string): string => slug.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase());

/** The hub's English names and sentences; `{}` until U5 adds them. */
interface HubTexts {
  readonly names?: Readonly<Record<string, string>>;
  readonly shows?: Readonly<Record<string, string>>;
}
const HUB: HubTexts = (en as { dashboardHub?: HubTexts }).dashboardHub ?? {};

/** The English text at a dotted key, or `undefined`. */
function english(key: string): string | undefined {
  let node: unknown = en;
  for (const part of key.split('.')) node = (node as Record<string, unknown> | undefined)?.[part];
  return typeof node === 'string' ? node : undefined;
}

/**
 * A page's description is the hub's sentence, or, once the page is rebuilt
 * on its refined board (US-0106, Committees first), the page's own
 * `dashboardViews.<view>.lede`. Either way it shows the English text of its key.
 */
function expectDescription(element: Element, slug: string): void {
  const key = element.getAttribute('data-i18n') ?? '';
  expect([`dashboardHub.shows.${camel(slug)}`, `dashboardViews.${camel(slug)}.lede`]).toContain(key);
  expect(element.textContent?.trim()).toBe(english(key));
}

const docs = new Map<string, Document>();
function load(file: string): Document {
  let doc = docs.get(file);
  if (!doc) {
    doc = new DOMParser().parseFromString(readFileSync(join(REPO_ROOT, file), 'utf8'), 'text/html');
    docs.set(file, doc);
  }
  return doc;
}

function main(doc: Document): HTMLElement {
  const found = doc.querySelector<HTMLElement>('main');
  expect(found).not.toBeNull();
  return found!;
}

/**
 * The container markup as Step 1 hashed it. U5 turns the static finding
 * heading from an h1 into an h2 (the page name is the h1; approved
 * 2026-12-07). On the 4 free views that heading sits inside the container,
 * so it is compared as the h1 it was recorded as.
 */
function recordedMarkup(container: HTMLElement): string {
  return container.innerHTML.replace(/<h2(\s[^>]*data-rm-part="heading"[^>]*)>([\s\S]*?)<\/h2>/, '<h1$1>$2</h1>');
}

/** True when `a` comes before `b` in the document. */
function before(a: Element, b: Element): boolean {
  return (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

function dashboardArea(doc: Document, page: PageHooks): Element | null {
  return tierOf(page.slug) === 'free' ? doc.getElementById(page.frameworkId) : doc.querySelector('[data-rm-gate-dashboard]');
}

function related(doc: Document): Element | null {
  return main(doc).querySelector('aside.dashboard-related, nav.rm-dashboard-related');
}

describe('dashboard pages, Direction A (AC1.8.2)', () => {
  it.each(PAGES)('$file has no banner picture or image and exactly one h1, the name', (page) => {
    const doc = load(page.file);
    expect(doc.querySelectorAll('.hero-banner, .hero-banner-picture, .hero-banner-bg, .hero-header-text, .election-countdown, .hero-stats')).toHaveLength(0);
    const banners = [...doc.querySelectorAll('img, source')].filter((el) => /banner/.test(`${el.getAttribute('src') ?? ''} ${el.getAttribute('srcset') ?? ''}`));
    expect(banners).toEqual([]);
    const h1s = doc.querySelectorAll('h1');
    expect(h1s).toHaveLength(1);
    // The hub's name, or, on a page whose board renames it (US-0106 U12:
    // Politician), the page's own `dashboardViews.<view>.name`.
    const key = h1s[0]!.getAttribute('data-i18n') ?? '';
    expect([`dashboardHub.names.${camel(page.slug)}`, `dashboardViews.${camel(page.slug)}.name`]).toContain(key);
    expect(h1s[0]!.textContent?.trim()).toBe(key.startsWith('dashboardHub.') ? HUB.names?.[camel(page.slug)] : english(key));
  });

  it.each(PAGES)('$file runs back link, name, summary, dashboard area, related dashboards', (page) => {
    const doc = load(page.file);
    const m = main(doc);
    const back = m.querySelector('nav.dashboard-page-back a.back-link');
    const name = m.querySelector('h1');
    const summary = m.querySelector('[data-rm-dashboard-summary]');
    const area = dashboardArea(doc, page);
    const rel = related(doc);
    for (const [label, el] of Object.entries({ back, name, summary, area, rel })) expect(el, label).not.toBeNull();
    expect(back!.getAttribute('href')).toBe(page.file === 'politician-dashboard.html' ? 'dashboard/index.html' : '../dashboard/index.html');
    expectDescription(summary!, page.slug);
    expect(before(back!, name!) && before(name!, summary!) && before(summary!, area!) && before(area!, rel!)).toBe(true);
  });

  it.each(PAGES)('$file lists related dashboards on .rm-card-grid only, each link with a data-testid', (page) => {
    const doc = load(page.file);
    const rel = related(doc)!;
    expect(rel).not.toBeNull();
    expect(rel.querySelectorAll('.rm-card-grid')).toHaveLength(1);
    expect(rel.querySelectorAll('.dashboard-tile-grid, .dashboard-tile, .rm-dashboard-tiles, [data-i18n-html]')).toHaveLength(0);
    const links = [...rel.querySelectorAll('a')];
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute('data-testid'), link.outerHTML).toMatch(/^dashboard-related-link-/);
      expect(link.closest('.rm-card-grid'), link.outerHTML).not.toBeNull();
    }
  });

  it.each(PAGES)('$file keeps every hook recorded in Step 1 and its chart markup', (page) => {
    const doc = load(page.file);
    const framework = doc.getElementById(page.frameworkId);
    expect(framework?.getAttribute('data-rm-dashboard')).toBe(page.slug);
    expect(doc.querySelectorAll('[data-rm-dashboard]'), 'the framework section is the only [data-rm-dashboard]').toHaveLength(1);
    const container = doc.getElementById(page.containerId);
    expect(container).not.toBeNull();
    expect(sha(recordedMarkup(container!)), 'the dashboard container markup is unchanged').toBe(page.containerHash);
    expect([...doc.querySelectorAll('canvas[id]')].map((c) => c.id)).toEqual(page.canvasIds);
    expect([...doc.querySelectorAll('a[href$=".csv"]')].map((a) => a.getAttribute('href'))).toEqual(page.csvLinks);
    const present = new Set([...doc.querySelectorAll('[data-i18n], [data-i18n-html]')].flatMap((n) => [n.getAttribute('data-i18n'), n.getAttribute('data-i18n-html')]));
    for (const key of page.i18nKeys) expect(present.has(key), key).toBe(true);
    expect([...doc.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'))).toEqual(page.scripts);
  });

  it.each(PAGES)('$file has no inline style attribute and no <style> element in <main>', (page) => {
    const m = main(load(page.file));
    expect(m.querySelectorAll('[style]')).toHaveLength(0);
    expect(m.querySelectorAll('style')).toHaveLength(0);
  });

  const SUBSCRIBER_PAGES = PAGES.filter((page) => tierOf(page.slug) === 'subscribers');
  const FREE_PAGES = PAGES.filter((page) => tierOf(page.slug) === 'free');

  it('has 10 subscriber pages and 4 free pages', () => {
    expect(SUBSCRIBER_PAGES).toHaveLength(10);
    expect(FREE_PAGES).toHaveLength(4);
  });

  it.each(SUBSCRIBER_PAGES)('$file carries the gate with all six parts, its dashboard inside the hidden area', (page) => {
    const doc = load(page.file);
    const gates = doc.querySelectorAll('[data-rm-gate]');
    expect(gates).toHaveLength(1);
    const gate = gates[0]!;
    expect(gate.getAttribute('data-rm-gate')).toBe(page.slug);
    for (const part of GATE_PARTS) {
      const found = gate.querySelectorAll(`[data-rm-gate-${part}]`);
      expect(found, part).toHaveLength(1);
      if (part !== 'heading') expect(found[0]!.hasAttribute('hidden'), `${part} starts hidden`).toBe(true);
    }
    const heading = gate.querySelector('[data-rm-gate-heading]')!;
    expect(heading.tagName).toBe('H1');
    expect(heading.getAttribute('tabindex')).toBe('-1');
    const area = gate.querySelector('[data-rm-gate-dashboard]')!;
    expect(area.contains(doc.getElementById(page.containerId))).toBe(true);
    expect(area.contains(doc.getElementById(page.frameworkId))).toBe(true);
  });

  it.each(FREE_PAGES)('$file carries no gate at all', (page) => {
    const html = readFileSync(join(REPO_ROOT, page.file), 'utf8');
    expect(html).not.toMatch(/data-rm-gate/);
  });

  it.each(SUBSCRIBER_PAGES)('$file keeps the name, summary and "What you get" outside the hidden area (ADR-006)', (page) => {
    const doc = load(page.file);
    const area = doc.querySelector('[data-rm-gate-dashboard]')!;
    const name = doc.querySelector('[data-rm-gate-heading]')!;
    const summary = doc.querySelector('[data-rm-dashboard-summary]')!;
    const offer = doc.querySelector('[data-rm-gate-offer]');
    expect(offer).not.toBeNull();
    for (const el of [name, summary, offer!]) {
      expect(area.contains(el)).toBe(false);
      expect(el.closest('[hidden]')).toBeNull();
    }
    expect(offer!.querySelector('h2')?.getAttribute('data-i18n')).toBe('dashboardGate.whatYouGet');
    const sentence = offer!.querySelector(`h2 + p[data-i18n]`);
    expect(sentence).not.toBeNull();
    expectDescription(sentence!, page.slug);
  });
});
