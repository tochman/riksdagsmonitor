/**
 * @module Tests/PublicPages/PartiesPage
 * @description The Parties page as its board draws it (US-0106 U8, US7.1,
 * AC7.1.1–AC7.1.3): the board's name and description inside the gate, the
 * framework section and the 3 "More charts" as framework views with question
 * titles behind the gate, the locked view's Parties wording with none of the
 * subscriber parts, the related dashboards of the board, head text that
 * describes the new content, and none of the old charts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import { REPO_ROOT } from './fixtures.js';

const PAGE = 'dashboards/parties.html';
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

const LEDE = 'dashboardViews.parties.lede';
const PAGE_TITLE = 'Parties: how each party has voted and won votes, this term and the last | Riksdagsmonitor';
const MORE_VIEWS = [
  { id: 'parties-history', group: 'partiesHistory' },
  { id: 'parties-presence', group: 'partiesPresence' },
  { id: 'parties-gaining', group: 'partiesGaining' },
] as const;
const OLD_CHART_IDS = ['partyEffectivenessChart', 'partyComparisonChart', 'coalitionAlignmentChart', 'partyMomentumChart'];
const PARTS = ['summary', 'figures', 'comparison', 'drill'] as const;

describe('the Parties page (US7.1)', () => {
  it('has the board’s name and description inside the gate and in the locked view (AC7.1.1)', () => {
    expect(english(LEDE)).toBe('How each party has voted and won votes, this term and the last.');
    const gate = doc.querySelector('[data-rm-gate="parties"]')!;
    const name = gate.querySelector('h1[data-rm-gate-heading]');
    expect(keyed(name)).toEqual({ key: 'dashboardHub.names.parties', text: 'Parties' });
    const summary = gate.querySelector('[data-rm-dashboard-summary]');
    expect(keyed(summary)).toEqual({ key: LEDE, text: english(LEDE) });
    const offerDescription = gate.querySelector('[data-rm-gate-offer] h2 + p');
    expect(keyed(offerDescription)).toEqual({ key: LEDE, text: english(LEDE) });
  });

  it('has the framework section and 3 "More charts" views with question titles, all behind the gate (AC7.1.3)', () => {
    const area = doc.querySelector('[data-rm-gate-dashboard]')!;
    const framework = doc.querySelector('[data-rm-dashboard="parties"]');
    expect(framework).not.toBeNull();
    expect(area.contains(framework)).toBe(true);
    expect(keyed(framework?.querySelector('h2[data-rm-part="heading"]'))).toEqual({ key: 'dashboardViews.parties.title', text: 'Parties' });
    const container = doc.getElementById('party-dashboard')!;
    expect(area.contains(container)).toBe(true);
    const views = [...doc.querySelectorAll('[data-rm-dashboard-view]')];
    expect(views.map((v) => v.getAttribute('data-rm-dashboard-view'))).toEqual(MORE_VIEWS.map((v) => v.id));
    MORE_VIEWS.forEach(({ id, group }, i) => {
      const view = views[i]!;
      expect(container.contains(view)).toBe(true);
      expect(view.id).toBe(id);
      const heading = view.querySelector(':scope > h2[data-rm-part="heading"]');
      expect(keyed(heading)).toEqual({ key: `dashboardViews.${group}.title`, text: english(`dashboardViews.${group}.title`) });
      expect(heading?.textContent?.trim()).toMatch(/\?$/);
      const lead = view.querySelector(':scope > p[data-rm-part="lead"]');
      expect(keyed(lead)).toEqual({ key: `dashboardViews.${group}.lead`, text: english(`dashboardViews.${group}.lead`) });
    });
  });

  it('words the locked view’s list for Parties and shows none of the subscriber parts (AC7.1.2)', () => {
    const offer = doc.querySelector('[data-rm-gate-offer]')!;
    const items = [...offer.querySelectorAll('ul[data-rm-gate-parts] > li')];
    expect(items.map((li) => li.getAttribute('data-rm-gate-part'))).toEqual([...PARTS]);
    items.forEach((li, i) => {
      const key = `dashboardViews.parties.youGet.${PARTS[i]}`;
      expect(keyed(li.querySelector('span'))).toEqual({ key, text: english(key) });
    });
    expect(english('dashboardViews.parties.youGet.comparison')).toBe('Each party’s share of votes won, this year against the same year last term.');
    expect(english('dashboardViews.parties.youGet.drill')).toBe('The members who voted against their party, party by party.');
    expect(offer.querySelectorAll('[data-rm-dashboard], [data-rm-dashboard-view], canvas, table')).toHaveLength(0);
    expect(offer.closest('[data-rm-gate-dashboard]')).toBeNull();
  });

  it('lists Coalitions, Government alignment and Members under "More dashboards"', () => {
    const links = [...doc.querySelectorAll('aside.dashboard-related a')];
    expect(links.map((a) => a.getAttribute('data-rm-dashboard-slug'))).toEqual(['coalitions', 'government-alignment', 'politician']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['coalitions.html', 'government-alignment.html', '../politician-dashboard.html']);
    expect(links.map((a) => a.getAttribute('data-i18n'))).toEqual(['dashboardHub.names.coalitions', 'dashboardHub.names.governmentAlignment', 'dashboardHub.names.politician']);
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Coalitions', 'Government alignment', 'Members']);
  });

  it('describes the new content in the title, meta description and JSON-LD', () => {
    expect(english('dashboards.parties.page_title')).toBe(PAGE_TITLE);
    expect(keyed(doc.querySelector('title'))).toEqual({ key: 'dashboards.parties.page_title', text: PAGE_TITLE });
    const description = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    expect(description).toMatch(/winning side/);
    expect(description).toMatch(/against their party/);
    expect(description).not.toMatch(/effectiveness|momentum|OSINT|intelligence/i);
    expect(doc.querySelector('meta[name="keywords"]')?.getAttribute('content')).not.toMatch(/OSINT|intelligence|momentum/i);
    expect(doc.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe(english(LEDE));
    expect(doc.querySelector('meta[name="twitter:description"]')?.getAttribute('content')).toBe(english(LEDE));
    expect(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('Parties | Riksdagsmonitor');
    expect(doc.querySelector('meta[name="twitter:title"]')?.getAttribute('content')).toBe('Parties | Riksdagsmonitor');
    const graph = (JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!) as { '@graph': Record<string, unknown>[] })['@graph'];
    const page = graph.find((node) => node['@type'] === 'WebPage')!;
    expect(page.name).toBe('Parties | Riksdagsmonitor');
    expect(page.description).toBe(english(LEDE));
    const dataset = graph.find((node) => node['@type'] === 'Dataset')!;
    expect(dataset.name).toBe('Parties');
    expect(String(dataset.description)).toMatch(/winning side/);
    expect(JSON.stringify(graph)).not.toMatch(/Effectiveness|Momentum|Political Intelligence|OSINT|🗳️/);
  });

  it('keeps none of the old charts or their texts, and main.ts loads the framework views', () => {
    for (const id of OLD_CHART_IDS) expect(doc.getElementById(id), id).toBeNull();
    expect(doc.querySelectorAll('main canvas, main .chart-card, main .dashboard-grid')).toHaveLength(0);
    const legacyKeys = [...doc.querySelectorAll('main [data-i18n], main [data-i18n-html], main [data-i18n-attr]')]
      .flatMap((n) => [n.getAttribute('data-i18n'), n.getAttribute('data-i18n-html'), n.getAttribute('data-i18n-attr')])
      .filter((k): k is string => k !== null && k.includes('dashboards.parties.'));
    expect(legacyKeys).toEqual([]);
    const main = readFileSync(join(REPO_ROOT, 'src/browser/main.ts'), 'utf8');
    expect(main).not.toMatch(/party-dashboard\.js/);
    expect(main).toMatch(/import\('\.\/dashboard-views\/pages\/parties\.js'\)/);
  });
});
