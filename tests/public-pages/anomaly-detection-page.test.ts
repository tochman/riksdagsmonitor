/**
 * @module Tests/PublicPages/AnomalyDetectionPage
 * @description The Anomaly detection page as its refined board draws it
 * (US-0106 U16, US15.1, AC15.1.1, AC15.1.3, AC15.1.4): the page's own
 * description, the framework section and 1 "More charts" view with a question
 * title, none of the dropped charts, the filters or the alert banner, the
 * related dashboards of the board, the locked view's Anomaly detection
 * wording, and no trace of the old module.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import en from '../../src/browser/i18n/locales/en.json' with { type: 'json' };
import { REPO_ROOT } from './fixtures.js';

const PAGE = 'dashboards/anomaly-detection.html';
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

const LEDE = 'dashboardViews.anomalyDetection.lede';
const MORE_VIEW = { id: 'anomaly-detection-timeline', group: 'anomalyDetectionTimeline' } as const;
const DROPPED_IDS = [
  'anomaly-alert-banner',
  'anomaly-severity-filter',
  'anomaly-type-filter',
  'anomaly-direction-filter',
  'anomaly-year-filter',
  'anomaly-timeline-chart',
  'zscore-distribution-chart',
  'anomaly-type-chart',
  'severity-heatmap',
  'quarterly-frequency-chart',
  'recent-anomalies-feed',
];
const PARTS = ['summary', 'figures', 'comparison', 'drill'] as const;

describe('the Anomaly detection page (US15.1)', () => {
  it('has the board’s description under the name and in the locked view (AC15.1.1)', () => {
    expect(english(LEDE)).toBe('Quarters when the Riksdag’s activity moved far from its usual pattern.');
    expect(keyed(doc.querySelector('[data-rm-dashboard-summary]'))).toEqual({ key: LEDE, text: english(LEDE) });
    expect(keyed(doc.querySelector('[data-rm-gate-offer] h2 + p'))).toEqual({ key: LEDE, text: english(LEDE) });
  });

  it('has the framework section and 1 "More charts" view with a question title, all behind the gate (AC15.1.4)', () => {
    const area = doc.querySelector('[data-rm-gate-dashboard]')!;
    const framework = doc.querySelector('[data-rm-dashboard="anomaly-detection"]');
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
    expect(heading?.textContent?.trim()).toBe('Which quarters were unusual since 2002?');
    const lead = `dashboardViews.${MORE_VIEW.group}.lead`;
    expect(keyed(view.querySelector(':scope > p[data-rm-part="lead"]'))).toEqual({ key: lead, text: english(lead) });
    expect(english(lead)).toBe('Every quarter’s distance from normal, as a timeline.');
    // The access policy finds the "More charts" by this id (access-policy.ts).
    expect(doc.getElementById('anomaly-detection-dashboard')?.contains(view)).toBe(true);
  });

  it('keeps none of the dropped charts, the filters, the alert banner or their texts (AC15.1.4)', () => {
    for (const id of DROPPED_IDS) expect(doc.getElementById(id), id).toBeNull();
    expect(doc.querySelectorAll('main canvas, main .chart-card, main .dashboard-filters, main .alert-banner, main select')).toHaveLength(0);
    const legacyKeys = [...doc.querySelectorAll('main [data-i18n], main [data-i18n-html], main [data-i18n-attr]')]
      .flatMap((n) => [n.getAttribute('data-i18n'), n.getAttribute('data-i18n-html'), n.getAttribute('data-i18n-attr')])
      .filter((k): k is string => k !== null && k.includes('dashboards.anomaly-detection.'));
    expect(legacyKeys).toEqual([]);
    expect(html).not.toMatch(/Z-score|Early Warning|CRITICAL ANOMALY/i);
  });

  it('lists Seasonal patterns, Election cycle and Attendance under "More dashboards"', () => {
    const links = [...doc.querySelectorAll('aside.dashboard-related a')];
    expect(links.map((a) => a.getAttribute('data-rm-dashboard-slug'))).toEqual(['seasonal-patterns', 'election-cycle', 'attendance']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['seasonal-patterns.html', 'election-cycle.html', 'attendance.html']);
    const keys = ['dashboardHub.names.seasonalPatterns', 'dashboardHub.names.electionCycle', 'dashboardHub.names.attendance'];
    expect(links.map((a) => a.getAttribute('data-i18n'))).toEqual(keys);
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Seasonal patterns', 'Election cycle', 'Attendance']);
  });

  it('words the locked view’s list for Anomaly detection (AC15.1.3)', () => {
    const items = [...doc.querySelectorAll('[data-rm-gate-offer] ul[data-rm-gate-parts] > li')];
    expect(items.map((li) => li.getAttribute('data-rm-gate-part'))).toEqual([...PARTS]);
    items.forEach((li, i) => {
      const key = `dashboardViews.anomalyDetection.youGet.${PARTS[i]}`;
      expect(keyed(li.querySelector('span'))).toEqual({ key, text: english(key) });
    });
    expect(english('dashboardViews.anomalyDetection.youGet.comparison'))
      .toBe('Each unusual quarter since 2002 and how far it stood from normal.');
    expect(english('dashboardViews.anomalyDetection.youGet.drill'))
      .toBe('What drove it: votes, documents and attendance against the usual for that quarter.');
  });

  it('has no trace of the old module: its loading line is gone and main.ts loads the framework views', () => {
    expect(doc.querySelector('main .dashboard-loader, main .dashboard-error, main .data-attribution')).toBeNull();
    expect([...doc.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'))).toEqual(['/src/browser/main.ts']);
    const main = readFileSync(join(REPO_ROOT, 'src/browser/main.ts'), 'utf8');
    expect(main).not.toMatch(/dashboards\/anomaly-detection\.js/);
    expect(main).toMatch(/import\('\.\/dashboard-views\/pages\/anomaly-detection\.js'\)/);
  });
});
