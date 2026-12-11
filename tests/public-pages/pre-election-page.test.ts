/**
 * @module Tests/PublicPages/PreElectionPage
 * @description The Pre-election page as its refined board draws it (US-0106
 * U14, US13.1, AC13.1.1, AC13.1.3, AC13.1.4): the page's own description,
 * the framework section and 1 "More charts" view with a question title,
 * none of the dropped charts or the hard-coded status cards, the related
 * dashboards of the board, the locked view's Pre-election wording, and no
 * trace of the old module.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import { REPO_ROOT } from './fixtures.js';

const PAGE = 'dashboards/pre-election.html';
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

const LEDE = 'dashboardViews.preElection.lede';
const MORE_VIEW = { id: 'pre-election-quarters', group: 'preElectionQuarters' } as const;
const DROPPED_IDS = [
  'q4-timeline-chart',
  'election-comparison-chart',
  'deviation-radar-chart',
  'party-trends-chart',
  'yoy-waterfall-chart',
  'warning-matrix',
];
const PARTS = ['summary', 'figures', 'comparison', 'drill'] as const;

describe('the Pre-election page (US13.1)', () => {
  it('has the board’s description under the name and in the locked view (AC13.1.1)', () => {
    expect(english(LEDE)).toBe('How the Riksdag works in the autumn of an election year, compared with other autumns.');
    expect(keyed(doc.querySelector('[data-rm-dashboard-summary]'))).toEqual({ key: LEDE, text: english(LEDE) });
    expect(keyed(doc.querySelector('[data-rm-gate-offer] h2 + p'))).toEqual({ key: LEDE, text: english(LEDE) });
  });

  it('has the framework section and 1 "More charts" view with a question title, all behind the gate (AC13.1.4)', () => {
    const area = doc.querySelector('[data-rm-gate-dashboard]')!;
    const framework = doc.querySelector('[data-rm-dashboard="pre-election"]');
    expect(framework).not.toBeNull();
    expect(area.contains(framework)).toBe(true);
    const views = [...doc.querySelectorAll('[data-rm-dashboard-view]')];
    expect(views.map((v) => v.getAttribute('data-rm-dashboard-view'))).toEqual([MORE_VIEW.id]);
    const view = views[0]!;
    expect(area.contains(view)).toBe(true);
    expect(view.id).toBe(MORE_VIEW.id);
    const heading = view.querySelector(':scope > h2[data-rm-part="heading"]');
    const title = `dashboardViews.${MORE_VIEW.group}.title`;
    expect(keyed(heading)).toEqual({ key: title, text: english(title) });
    expect(heading?.textContent?.trim()).toBe('What happens in the last year before an election?');
    const lead = `dashboardViews.${MORE_VIEW.group}.lead`;
    expect(keyed(view.querySelector(':scope > p[data-rm-part="lead"]'))).toEqual({ key: lead, text: english(lead) });
    // The access policy finds the "More charts" by this id (access-policy.ts).
    expect(doc.getElementById('pre-election-dashboard')?.contains(view)).toBe(true);
  });

  it('keeps none of the dropped charts, the status cards or their texts (AC13.1.4)', () => {
    for (const id of DROPPED_IDS) expect(doc.getElementById(id), id).toBeNull();
    expect(doc.querySelectorAll('main canvas, main .chart-card, main .status-card, main .status-cards, main select')).toHaveLength(0);
    const legacyKeys = [...doc.querySelectorAll('main [data-i18n], main [data-i18n-html], main [data-i18n-attr]')]
      .flatMap((n) => [n.getAttribute('data-i18n'), n.getAttribute('data-i18n-html'), n.getAttribute('data-i18n-attr')])
      .filter((k): k is string => k !== null && k.includes('dashboards.pre-election.'));
    expect(legacyKeys).toEqual([]);
    expect(html).not.toMatch(/16,750|Q4 2023-2025|Early Warning/);
  });

  it('lists Election cycle, Seasonal patterns and Parties under "More dashboards"', () => {
    const links = [...doc.querySelectorAll('aside.dashboard-related a')];
    expect(links.map((a) => a.getAttribute('data-rm-dashboard-slug'))).toEqual(['election-cycle', 'seasonal-patterns', 'parties']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['election-cycle.html', 'seasonal-patterns.html', 'parties.html']);
    const keys = ['dashboardHub.names.electionCycle', 'dashboardHub.names.seasonalPatterns', 'dashboardHub.names.parties'];
    expect(links.map((a) => a.getAttribute('data-i18n'))).toEqual(keys);
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Election cycle', 'Seasonal patterns', 'Parties']);
  });

  it('words the locked view’s list for Pre-election (AC13.1.3)', () => {
    const items = [...doc.querySelectorAll('[data-rm-gate-offer] ul[data-rm-gate-parts] > li')];
    expect(items.map((li) => li.getAttribute('data-rm-gate-part'))).toEqual([...PARTS]);
    items.forEach((li, i) => {
      const key = `dashboardViews.preElection.youGet.${PARTS[i]}`;
      expect(keyed(li.querySelector('span'))).toEqual({ key, text: english(key) });
    });
    expect(english('dashboardViews.preElection.youGet.comparison')).toBe('Each election autumn since 2002 against a usual autumn.');
    expect(english('dashboardViews.preElection.youGet.drill'))
      .toBe('That autumn in figures: votes, documents, attendance and how unusual it was.');
  });

  it('has no trace of the old module: its loading line is gone and main.ts loads the framework views', () => {
    expect(doc.querySelector('main .dashboard-loader, main .dashboard-error, main .data-attribution')).toBeNull();
    expect([...doc.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'))).toEqual(['/src/browser/main.ts']);
    const main = readFileSync(join(REPO_ROOT, 'src/browser/main.ts'), 'utf8');
    expect(main).not.toMatch(/dashboards\/pre-election\.js/);
    expect(main).toMatch(/import\('\.\/dashboard-views\/pages\/pre-election\.js'\)/);
  });
});
