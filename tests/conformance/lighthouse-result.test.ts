/**
 * @file tests/conformance/lighthouse-result.test.ts
 * @description The Lighthouse result record and the baseline comparison
 * (US-0405 U9, US2.3 AC2.3.1 and AC2.3.2, NFR1, US2.1 AC2.1.1 page kinds).
 * The report fixture is a trimmed copy of a real Lighthouse 13 mobile report
 * of `/privacy.html`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  compareToBaseline,
  isLighthouseFile,
  PAGE_KINDS,
  pageKindOf,
  toLighthouseResult,
  type LighthouseFile,
  type LighthouseReport,
  type LighthouseResult,
} from '../../scripts/lighthouse-batch/result.js';

const FIXTURE = path.resolve(__dirname, '../fixtures/conformance/lighthouse-report-privacy.json');
const realReport = (): LighthouseReport => JSON.parse(readFileSync(FIXTURE, 'utf8')) as LighthouseReport;

const result = (pageUrl: string, performance: number, accessibility: number): LighthouseResult => ({
  pageUrl,
  pageKind: pageKindOf(pageUrl.replace(/^\//, '')),
  performance,
  accessibility,
  run: 'run-1',
});

describe('LighthouseResult (US2.3, NFR1)', () => {
  it('maps a Lighthouse report to { pageUrl, pageKind, performance, accessibility, run } with rounded 0-100 scores', () => {
    const report = realReport();
    const categories = report.categories ?? {};
    categories.performance = { score: 0.876 };
    expect(toLighthouseResult(report, { pageKind: 'privacy', run: '2026-12-07T21:40:26Z' })).toEqual({
      pageUrl: '/privacy.html',
      pageKind: 'privacy',
      performance: 88,
      accessibility: 100,
      run: '2026-12-07T21:40:26Z',
    });
  });

  it('throws with the page named when a category is missing or has no score, never recording 0', () => {
    const noAccessibility = realReport();
    delete noAccessibility.categories?.accessibility;
    expect(() => toLighthouseResult(noAccessibility, { pageKind: 'privacy', run: 'r' })).toThrow(/\/privacy\.html.*accessibility/);

    const nullScore = realReport();
    const categories = nullScore.categories ?? {};
    categories.performance = { score: null };
    expect(() => toLighthouseResult(nullScore, { pageKind: 'privacy', run: 'r' })).toThrow(/\/privacy\.html.*performance/);
  });

  it('compareToBaseline lists the pages below 90 and the pages that dropped, each sorted by score', () => {
    const baseline = [result('/a.html', 95, 100), result('/b.html', 92, 98), result('/c.html', 80, 90), result('/d.html', 99, 99)];
    const current = [result('/a.html', 85, 100), result('/b.html', 91, 70), result('/c.html', 82, 90), result('/d.html', 99, 99)];
    const comparison = compareToBaseline(current, baseline);
    expect(comparison.below90.map((p) => p.pageUrl)).toEqual(['/b.html', '/c.html', '/a.html']);
    expect(comparison.dropped.map((p) => p.pageUrl)).toEqual(['/b.html', '/a.html']);
    expect(comparison.dropped[0]?.baseline).toEqual({ performance: 92, accessibility: 98 });
    expect(comparison.newPages).toEqual([]);
  });

  it('lists a page with no baseline entry as new, not as a drop', () => {
    const comparison = compareToBaseline([result('/a.html', 95, 95), result('/new.html', 50, 60)], [result('/a.html', 95, 95)]);
    expect(comparison.newPages.map((p) => p.pageUrl)).toEqual(['/new.html']);
    expect(comparison.dropped).toEqual([]);
    expect(comparison.below90.map((p) => p.pageUrl)).toEqual(['/new.html']);

    const noBaseline = compareToBaseline([result('/a.html', 95, 95)], null);
    expect(noBaseline.newPages.map((p) => p.pageUrl)).toEqual(['/a.html']);
  });

  it('the results file and the baseline file share one schema, checked by a type guard', () => {
    const file: LighthouseFile = {
      schemaVersion: 1,
      kind: 'results',
      run: { id: 'run-1', commit: 'abc1234', measuredAt: '2026-12-07T21:40:26Z', lighthouseVersion: '13.7.0', formFactor: 'mobile', mode: 'sample' },
      results: [result('/privacy.html', 87, 100)],
      failed: [{ pageUrl: '/broken.html', pageKind: 'other', error: 'timeout', run: 'run-1' }],
    };
    expect(isLighthouseFile(file)).toBe(true);
    expect(isLighthouseFile({ ...file, kind: 'baseline' })).toBe(true);
    expect(isLighthouseFile({ ...file, kind: 'other' })).toBe(false);
    expect(isLighthouseFile({ ...file, results: [{ ...file.results[0], performance: '87' }] })).toBe(false);
    expect(isLighthouseFile({ ...file, results: [{ ...file.results[0], accessibility: 101 }] })).toBe(false);
    expect(isLighthouseFile({ ...file, run: { ...file.run, commit: undefined } })).toBe(false);
    expect(isLighthouseFile(null)).toBe(false);
  });

  it('maps every one of the 16 page kinds of AC2.1.1 and puts every other path into "other"', () => {
    const older = new Set(['news/2026-02-10-biodiversity-citizenship-en.html']);
    const samples: Record<string, string> = {
      'index.html': 'homepage',
      'news/index.html': 'news-list',
      'news/2026-06-13-realtime-monitor-en.html': 'article',
      'news/2026-02-10-biodiversity-citizenship-en.html': 'older-article',
      'dashboard/index.html': 'dashboard-hub',
      'dashboards/parties.html': 'dashboard',
      'politician-dashboard.html': 'politician-dashboard',
      'political-intelligence_sv.html': 'political-intelligence',
      'sitemap.html': 'sitemap',
      'learn/2-how-a-bill-becomes-law-sv.html': 'learn',
      'subscribe/index.html': 'subscribe',
      'sign-in/index.html': 'sign-in',
      'account/index.html': 'account',
      'members/saved-searches/index.html': 'members',
      'privacy_sv.html': 'privacy',
      'open-data/index.html': 'open-data',
    };
    expect(PAGE_KINDS).toHaveLength(16);
    expect(new Set(Object.values(samples))).toEqual(new Set(PAGE_KINDS));
    for (const [rel, kind] of Object.entries(samples)) expect(pageKindOf(rel, older), rel).toBe(kind);
    expect(pageKindOf('/dashboards/parties.html')).toBe('dashboard');
    // An article kept as a folder page (news/<slug>/index.html), as two older pages are.
    expect(pageKindOf('news/2026-05-08-realtime-pulse/index_sv.html', new Set(['news/2026-05-08-realtime-pulse/index_sv.html']))).toBe('older-article');
    expect(pageKindOf('news/2026-05-08-realtime-pulse/index.html')).toBe('article');
    for (const rel of ['about.html', 'assets/demo.html', 'dashboards/nested/x.html', 'cia-data/report.html']) {
      expect(pageKindOf(rel, older), rel).toBe('other');
    }
  });
});
