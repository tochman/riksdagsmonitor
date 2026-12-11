/**
 * @module Tests/PublicPages/SeasonalPatternsPage
 * @description The Seasonal patterns page as its refined board draws it
 * (US-0106 U15, US14.1, AC14.1.1, AC14.1.2, AC14.1.3): the page's own
 * description, the framework section and no "More charts" section (the
 * board's one "More charts" chart cannot be built from the data), none of
 * the dropped charts or the filters, the related dashboards of the board,
 * the locked view's Seasonal patterns wording, and no trace of the old
 * module.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import { REPO_ROOT } from './fixtures.js';

const PAGE = 'dashboards/seasonal-patterns.html';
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

const LEDE = 'dashboardViews.seasonalPatterns.lede';
const DROPPED_IDS = [
  'seasonal-heatmap',
  'zscore-timeline-chart',
  'quarter-comparison-chart',
  'classification-chart',
  'qoq-change-chart',
  'seasonal-year-filter',
  'seasonal-quarter-filter',
  'seasonal-election-filter',
  'classification-filter',
];
const PARTS = ['summary', 'figures', 'comparison', 'drill'] as const;

describe('the Seasonal patterns page (US14.1)', () => {
  it('has the board’s description under the name and in the locked view (AC14.1.1)', () => {
    expect(english(LEDE)).toBe('When in the year the Riksdag votes, and when it writes.');
    expect(keyed(doc.querySelector('[data-rm-dashboard-summary]'))).toEqual({ key: LEDE, text: english(LEDE) });
    expect(keyed(doc.querySelector('[data-rm-gate-offer] h2 + p'))).toEqual({ key: LEDE, text: english(LEDE) });
  });

  it('has the framework section behind the gate and no "More charts" section (AC14.1.3)', () => {
    const area = doc.querySelector('[data-rm-gate-dashboard]')!;
    const framework = doc.querySelector('[data-rm-dashboard="seasonal-patterns"]');
    expect(framework).not.toBeNull();
    expect(area.contains(framework)).toBe(true);
    // The access policy and the lazy loader find the dashboard by this id (access-policy.ts, main.ts).
    expect(doc.getElementById('seasonal-patterns-dashboard')).toBe(framework);
    expect(doc.querySelectorAll('[data-rm-dashboard-view], .rm-more-charts')).toHaveLength(0);
    expect(doc.querySelector('[data-i18n="dashboardFramework.moreCharts"]')).toBeNull();
    expect(area.children).toHaveLength(1);
  });

  it('keeps none of the dropped charts, the filters or their texts (AC14.1.3)', () => {
    for (const id of DROPPED_IDS) expect(doc.getElementById(id), id).toBeNull();
    expect(doc.querySelectorAll('main canvas, main .chart-card, main .dashboard-filters, main select')).toHaveLength(0);
    const legacyKeys = [...doc.querySelectorAll('main [data-i18n], main [data-i18n-html], main [data-i18n-attr]')]
      .flatMap((n) => [n.getAttribute('data-i18n'), n.getAttribute('data-i18n-html'), n.getAttribute('data-i18n-attr')])
      .filter((k): k is string => k !== null && k.includes('dashboards.seasonal-patterns.'));
    expect(legacyKeys).toEqual([]);
    expect(html).not.toMatch(/Z-Score|Heat Map|Quarter-over-Quarter|349 MPs/);
  });

  it('lists Election cycle, Anomaly detection and Pre-election under "More dashboards", by their hub names', () => {
    const links = [...doc.querySelectorAll('aside.dashboard-related a')];
    expect(links.map((a) => a.getAttribute('data-rm-dashboard-slug'))).toEqual(['election-cycle', 'anomaly-detection', 'pre-election']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['election-cycle.html', 'anomaly-detection.html', 'pre-election.html']);
    const keys = ['dashboardHub.names.electionCycle', 'dashboardHub.names.anomalyDetection', 'dashboardHub.names.preElection'];
    expect(links.map((a) => a.getAttribute('data-i18n'))).toEqual(keys);
    expect(links.map((a) => a.textContent?.trim())).toEqual(keys.map((k) => english(k)));
  });

  it('words the locked view’s list for Seasonal patterns and has no trace of the old module (AC14.1.2)', () => {
    const items = [...doc.querySelectorAll('[data-rm-gate-offer] ul[data-rm-gate-parts] > li')];
    expect(items.map((li) => li.getAttribute('data-rm-gate-part'))).toEqual([...PARTS]);
    items.forEach((li, i) => {
      const key = `dashboardViews.seasonalPatterns.youGet.${PARTS[i]}`;
      expect(keyed(li.querySelector('span'))).toEqual({ key, text: english(key) });
    });
    expect(english('dashboardViews.seasonalPatterns.youGet.comparison')).toBe('Each quarter of the newest year against the average since 2002.');
    expect(english('dashboardViews.seasonalPatterns.youGet.drill')).toBe('The quarter in figures: votes and documents against the average.');
    expect(doc.querySelector('main .dashboard-loader, main .dashboard-error, main .data-attribution')).toBeNull();
    expect([...doc.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'))).toEqual(['/src/browser/main.ts']);
    const main = readFileSync(join(REPO_ROOT, 'src/browser/main.ts'), 'utf8');
    expect(main).not.toMatch(/dashboards\/seasonal-patterns\.js/);
    expect(main).toMatch(/import\('\.\/dashboard-views\/pages\/seasonal-patterns\.js'\)/);
  });
});
