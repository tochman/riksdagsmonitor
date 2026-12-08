/**
 * @module Tests/PublicPages/ElectionCyclePage
 * @description The Election cycle page as its refined board draws it (US-0106
 * U13, US12.1, AC12.1.1–AC12.1.3): the page's own description, the framework
 * section and the 2 "More charts" as framework views with question titles,
 * none of the 5 dropped charts or their filters, the related dashboards of
 * the board, the locked view's Election cycle wording, and no trace of the
 * old module.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import { REPO_ROOT } from './fixtures.js';

const PAGE = 'dashboards/election-cycle.html';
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

const LEDE = 'dashboardViews.electionCycle.lede';
const MORE_VIEWS = [
  { id: 'election-cycle-parties', group: 'electionCycleParties' },
  { id: 'election-cycle-terms', group: 'electionCycleTerms' },
] as const;
const DROPPED_IDS = [
  'cycle-timeline-chart',
  'decision-heatmap',
  'risk-forecast-chart',
  'temporal-trends-chart',
  'party-tier-chart',
  'election-cycle-filter',
  'election-party-filter',
  'election-metric-filter',
];
const PARTS = ['summary', 'figures', 'comparison', 'drill'] as const;

describe('the Election cycle page (US12.1)', () => {
  it('has the board’s description under the name and in the locked view (AC12.1.1)', () => {
    expect(english(LEDE)).toBe('How the Riksdag’s work rises and falls over the four years between elections.');
    const summary = doc.querySelector('[data-rm-dashboard-summary]');
    expect(keyed(summary)).toEqual({ key: LEDE, text: english(LEDE) });
    const offerDescription = doc.querySelector('[data-rm-gate-offer] h2 + p');
    expect(keyed(offerDescription)).toEqual({ key: LEDE, text: english(LEDE) });
  });

  it('has the framework section and 2 "More charts" views with question titles, all behind the gate (AC12.1.3)', () => {
    const area = doc.querySelector('[data-rm-gate-dashboard]')!;
    const framework = doc.querySelector('[data-rm-dashboard="election-cycle"]');
    expect(framework).not.toBeNull();
    expect(area.contains(framework)).toBe(true);
    const views = [...doc.querySelectorAll('[data-rm-dashboard-view]')];
    expect(views.map((v) => v.getAttribute('data-rm-dashboard-view'))).toEqual(MORE_VIEWS.map((v) => v.id));
    MORE_VIEWS.forEach(({ id, group }, i) => {
      const view = views[i]!;
      expect(area.contains(view)).toBe(true);
      expect(view.id).toBe(id);
      const heading = view.querySelector(':scope > h2[data-rm-part="heading"]');
      expect(keyed(heading)).toEqual({ key: `dashboardViews.${group}.title`, text: english(`dashboardViews.${group}.title`) });
      expect(heading?.textContent?.trim()).toMatch(/\?$/);
      const lead = view.querySelector(':scope > p[data-rm-part="lead"]');
      expect(keyed(lead)).toEqual({ key: `dashboardViews.${group}.lead`, text: english(`dashboardViews.${group}.lead`) });
    });
    // The access policy finds the "More charts" by this id (access-policy.ts).
    expect(doc.getElementById('election-cycle-dashboard')?.contains(views[0]!)).toBe(true);
  });

  it('keeps none of the 5 dropped charts or their filters (AC12.1.3)', () => {
    for (const id of DROPPED_IDS) expect(doc.getElementById(id), id).toBeNull();
    expect(doc.querySelectorAll('main canvas, main .chart-card, main select')).toHaveLength(0);
    const legacyKeys = [...doc.querySelectorAll('main [data-i18n], main [data-i18n-html], main [data-i18n-attr]')]
      .flatMap((n) => [n.getAttribute('data-i18n'), n.getAttribute('data-i18n-html'), n.getAttribute('data-i18n-attr')])
      .filter((k): k is string => k !== null && k.includes('dashboards.election-cycle.'));
    expect(legacyKeys).toEqual([]);
  });

  it('lists Pre-election, Seasonal patterns and Anomaly detection under "More dashboards"', () => {
    const links = [...doc.querySelectorAll('aside.dashboard-related a')];
    expect(links.map((a) => a.getAttribute('data-rm-dashboard-slug'))).toEqual(['pre-election', 'seasonal-patterns', 'anomaly-detection']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['pre-election.html', 'seasonal-patterns.html', 'anomaly-detection.html']);
    expect(links.map((a) => a.getAttribute('data-i18n'))).toEqual([
      'dashboardHub.names.preElection',
      'dashboardHub.names.seasonalPatterns',
      'dashboardHub.names.anomalyDetection',
    ]);
    expect(links.map((a) => a.textContent?.trim())).toEqual([
      english('dashboardHub.names.preElection'),
      english('dashboardHub.names.seasonalPatterns'),
      english('dashboardHub.names.anomalyDetection'),
    ]);
  });

  it('words the locked view’s list for Election cycle', () => {
    const items = [...doc.querySelectorAll('[data-rm-gate-offer] ul[data-rm-gate-parts] > li')];
    expect(items.map((li) => li.getAttribute('data-rm-gate-part'))).toEqual([...PARTS]);
    items.forEach((li, i) => {
      const key = `dashboardViews.electionCycle.youGet.${PARTS[i]}`;
      expect(keyed(li.querySelector('span'))).toEqual({ key, text: english(key) });
    });
    expect(english('dashboardViews.electionCycle.youGet.comparison')).toBe('Each year of the term against the same year last term.');
  });

  it('has no trace of the old module: no loader, error or attribution line, and main.ts loads the framework views', () => {
    expect(doc.querySelector('main .dashboard-loader, main .dashboard-error, main .dashboard-attribution')).toBeNull();
    expect(html).not.toMatch(/Loading data\.\.\./);
    expect([...doc.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'))).toEqual(['/src/browser/main.ts']);
    const main = readFileSync(join(REPO_ROOT, 'src/browser/main.ts'), 'utf8');
    expect(main).not.toMatch(/dashboards\/election-cycle\.js/);
    expect(main).toMatch(/import\('\.\/dashboard-views\/pages\/election-cycle\.js'\)/);
  });
});
