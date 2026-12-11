/**
 * @module Tests/PublicPages/PoliticianPage
 * @description The Politician page as its board draws it (US-0106 U12,
 * US11.1, AC11.1.1, AC11.1.4, AC11.1.5): the board's name and description
 * inside the gate, the framework section and the 3 "More charts" sections
 * with their titles behind the gate, no "Work In Progress - Demo Data"
 * banner, the locked view's Politician wording with none of the subscriber
 * parts, the related dashboards of the board, head text that describes the
 * new content, and none of the old charts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import { REPO_ROOT } from './fixtures.js';

const PAGE = 'politician-dashboard.html';
const html = readFileSync(join(REPO_ROOT, PAGE), 'utf8');
const doc = new DOMParser().parseFromString(html, 'text/html');

/** The English text at a dotted key, or `undefined`. */
function english(key: string): string | undefined {
  let node: unknown = en;
  for (const part of key.split('.')) node = (node as Record<string, unknown> | undefined)?.[part];
  return typeof node === 'string' ? node : undefined;
}

/** The element's `data-i18n` key and trimmed text. */
function keyed(element: Element | null | undefined): { key: string | null; text: string | undefined } {
  return { key: element?.getAttribute('data-i18n') ?? null, text: element?.textContent?.trim() };
}

const LEDE = 'dashboardViews.politician.lede';
const PAGE_TITLE = 'Politician: what each member of the Riksdag does | Riksdagsmonitor';
const MORE_VIEWS = [
  { id: 'politician-documents', group: 'politicianDocuments', question: true },
  { id: 'politician-lookup', group: 'politicianLookup', question: false },
  { id: 'politician-experience', group: 'politicianExperience', question: true },
] as const;
const OLD_CHART_IDS = [
  'top10-productive-container', 'top10-influential-container', 'top10-rising-stars-container', 'top10-controversial-container',
  'career-trajectory-chart', 'productivity-influence-chart', 'experience-distribution-chart',
];
const PARTS = ['summary', 'figures', 'comparison', 'drill'] as const;

describe('the Politician page (US11.1)', () => {
  it('has the board’s name and description inside the gate and in the locked view (AC11.1.1)', () => {
    expect(english(LEDE)).toBe('What each member of the Riksdag does: documents, votes and attendance.');
    const gate = doc.querySelector('[data-rm-gate="politician"]')!;
    expect(keyed(gate.querySelector('h1[data-rm-gate-heading]'))).toEqual({ key: 'dashboardViews.politician.name', text: 'Politician' });
    expect(keyed(gate.querySelector('[data-rm-dashboard-summary]'))).toEqual({ key: LEDE, text: english(LEDE) });
    expect(keyed(gate.querySelector('[data-rm-gate-offer] h2 + p'))).toEqual({ key: LEDE, text: english(LEDE) });
  });

  it('has the framework section and 3 "More charts" sections with the board’s titles and lines, all behind the gate (AC11.1.5)', () => {
    const area = doc.querySelector('[data-rm-gate-dashboard]')!;
    const framework = doc.querySelector('[data-rm-dashboard="politician"]');
    expect(framework).not.toBeNull();
    expect(area.contains(framework)).toBe(true);
    expect(keyed(framework?.querySelector('h2[data-rm-part="heading"]')))
      .toEqual({ key: 'dashboardViews.politician.title', text: english('dashboardViews.politician.title') });
    const container = doc.getElementById('politician-dashboard')!;
    expect(area.contains(container)).toBe(true);
    const views = [...doc.querySelectorAll('[data-rm-dashboard-view]')];
    expect(views.map((v) => v.getAttribute('data-rm-dashboard-view'))).toEqual(MORE_VIEWS.map((v) => v.id));
    MORE_VIEWS.forEach(({ id, group, question }, i) => {
      const view = views[i]!;
      expect(container.contains(view)).toBe(true);
      expect(view.id).toBe(id);
      const heading = view.querySelector(':scope > h2[data-rm-part="heading"]');
      expect(keyed(heading)).toEqual({ key: `dashboardViews.${group}.title`, text: english(`dashboardViews.${group}.title`) });
      if (question) expect(heading?.textContent?.trim()).toMatch(/\?$/);
      const lead = view.querySelector(':scope > p[data-rm-part="lead"]');
      expect(keyed(lead)).toEqual({ key: `dashboardViews.${group}.lead`, text: english(`dashboardViews.${group}.lead`) });
    });
  });

  it('has no "Work In Progress - Demo Data" banner (AC11.1.5)', () => {
    expect(doc.querySelector('.wip-banner')).toBeNull();
    expect(html).not.toMatch(/Work In Progress|Demo Data|placeholder\/sample data/);
    expect(html).not.toMatch(/politicians\.(work_in_progress_demo_data|this_dashboard_is_currently_under|real_cia_csv_data_integration)/);
  });

  it('words the locked view’s list for Politician and shows none of the subscriber parts (AC11.1.4)', () => {
    const offer = doc.querySelector('[data-rm-gate-offer]')!;
    const items = [...offer.querySelectorAll('ul[data-rm-gate-parts] > li')];
    expect(items.map((li) => li.getAttribute('data-rm-gate-part'))).toEqual([...PARTS]);
    items.forEach((li, i) => {
      const key = `dashboardViews.politician.youGet.${PARTS[i]}`;
      expect(keyed(li.querySelector('span'))).toEqual({ key, text: english(key) });
    });
    expect(offer.querySelectorAll('[data-rm-dashboard], [data-rm-dashboard-view], canvas, table, form')).toHaveLength(0);
    expect(offer.closest('[data-rm-gate-dashboard]')).toBeNull();
  });

  it('lists Parties, Risk and Ministers under "More dashboards"', () => {
    const links = [...doc.querySelectorAll('aside.dashboard-related a')];
    expect(links.map((a) => a.getAttribute('data-rm-dashboard-slug'))).toEqual(['parties', 'risk', 'ministers']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['dashboards/parties.html', 'dashboards/risk.html', 'dashboards/ministers.html']);
    expect(links.map((a) => a.getAttribute('data-i18n'))).toEqual(['dashboardHub.names.parties', 'dashboardHub.names.risk', 'dashboardHub.names.ministers']);
  });

  it('describes the new content in the title, meta description and JSON-LD', () => {
    expect(english('politicians.page_title')).toBe(PAGE_TITLE);
    expect(keyed(doc.querySelector('title'))).toEqual({ key: 'politicians.page_title', text: PAGE_TITLE });
    const description = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    expect(description).toMatch(/documents/);
    expect(description).toMatch(/attendance|absence/);
    expect(description).not.toMatch(/OSINT|intelligence|influence|rising stars|controversial|productivity/i);
    expect(doc.querySelector('meta[name="keywords"]')?.getAttribute('content')).not.toMatch(/OSINT|intelligence|influence|productivity/i);
    expect(doc.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe(english(LEDE));
    expect(doc.querySelector('meta[name="twitter:description"]')?.getAttribute('content')).toBe(english(LEDE));
    expect(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('Politician | Riksdagsmonitor');
    expect(doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content')).toBe('Politician | Riksdagsmonitor');
    const graph = (JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!) as { '@graph': Record<string, unknown>[] })['@graph'];
    const page = graph.find((node) => node['@type'] === 'WebPage')!;
    expect(page.name).toBe('Politician | Riksdagsmonitor');
    expect(page.description).toBe(english(LEDE));
    expect(JSON.stringify(graph)).not.toMatch(/Productivity|Influence|OSINT|Career|intelligence/);
  });

  it('keeps none of the old charts or their texts, and main.ts loads the framework views', () => {
    for (const id of OLD_CHART_IDS) expect(doc.getElementById(id), id).toBeNull();
    expect(doc.querySelectorAll('main canvas, main .chart-card, main .dashboard-grid, main .loading-spinner')).toHaveLength(0);
    const legacyKeys = [...doc.querySelectorAll('main [data-i18n], main [data-i18n-html], main [data-i18n-attr]')]
      .flatMap((n) => [n.getAttribute('data-i18n'), n.getAttribute('data-i18n-html'), n.getAttribute('data-i18n-attr')])
      .filter((k): k is string => k !== null && k.startsWith('politicians.'));
    expect(legacyKeys).toEqual([]);
    const main = readFileSync(join(REPO_ROOT, 'src/browser/main.ts'), 'utf8');
    expect(main).not.toMatch(/politician-dashboard\.js/);
    expect(main).toMatch(/import\('\.\/dashboard-views\/pages\/politician\.js'\)/);
  });
});
