/**
 * @file tests/dashboard-framework/contract-parts.test.ts
 * @description The new optional parts of the view contract (US-0106 U1,
 * FR1.1, FR1.3, FR2.4): `summary`, a `comparison` series and a `drill`-down
 * are typed and optional, so the existing views build unchanged; a figure
 * with a zero or empty denominator is "n/a" with its reason, never 0; and the
 * figure copy text and the citation line are built from the value, label,
 * data date, dashboard name and slug.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, expectTypeOf, it } from 'vitest';

import {
  citationText,
  dashboardUrl,
  figureCopyText,
  figureDisplay,
  percentOf,
  type ComparisonSeries,
  type DashboardView,
  type DrillItems,
  type DrillSpec,
  type ViewContext,
  type ViewResult,
} from '../../src/browser/dashboard-framework/index.js';
import { resolvePeriod } from '../../src/browser/dashboard-framework/model.js';
import { echoText, englishText } from './helpers.js';

const chart = {
  type: 'bar' as const,
  labels: ['Party A', 'Party B'],
  series: [{ label: '2025', data: [80, 60] }],
  unit: 'percent' as const,
  labelHeading: 'Party',
};

const english: ViewContext = { text: englishText(), lang: 'en' };

describe('view contract: optional parts', () => {
  it('keeps every new part optional, so a view that sets none still builds as before', () => {
    const plain: ViewResult = { finding: 'A finding', figures: [], chart, explainer: 'What it shows' };
    const view: DashboardView = { id: 'plain', sources: {}, periods: () => [{ id: '2025', label: '2025' }], build: () => plain };
    const resolved = resolvePeriod(view, {}, '2025', { text: echoText, lang: 'en' });
    expect(resolved.empty).toBe(false);
    expect(resolved.empty === false && resolved.result.summary).toBeUndefined();
    expect(resolved.empty === false && resolved.result.drill).toBeUndefined();
    expectTypeOf<ViewResult['summary']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<ViewResult['comparison']>().toEqualTypeOf<ComparisonSeries | undefined>();
    expectTypeOf<ViewResult['drill']>().toEqualTypeOf<DrillSpec | undefined>();
  });

  it('types the summary, the comparison series and the drill-down a view may set', async () => {
    const drill: DrillSpec = {
      title: 'the members behind this figure',
      what: 'the members',
      load: async (bar) => ({ items: [{ name: `Member 1 (${bar.label})`, detail: '6 votes', href: '/profiles/members/0123' }] }),
    };
    const full: ViewResult = {
      finding: 'A finding',
      summary: 'Two or three sentences.',
      figures: [],
      chart,
      comparison: { label: '2021', data: [70, null] },
      drill,
      explainer: 'What it shows',
    };
    const items: DrillItems = await full.drill!.load({ index: 0, label: 'Party A' });
    expect(items.items[0]).toEqual({ name: 'Member 1 (Party A)', detail: '6 votes', href: '/profiles/members/0123' });
    expect(full.comparison?.data).toEqual([70, null]);
  });
});

describe('figures with no value (FR2.4)', () => {
  it('gives no share, never 0, for a zero or empty denominator', () => {
    expect(percentOf(3, 0)).toBeNull();
    expect(percentOf(3, null)).toBeNull();
    expect(percentOf(3, undefined)).toBeNull();
    expect(percentOf(null, 10)).toBeNull();
    expect(percentOf(0, 10)).toBe(0);
    expect(percentOf(1, 4)).toBe(25);
  });

  it('shows "n/a" with its reason for a figure with no value, and the view\'s own reason when it names one', () => {
    const none = figureDisplay({ key: 'win', label: 'Votes on the winning side', value: null, unit: 'percent' }, english);
    expect(none.value).toBe('n/a');
    expect(none.reason).toBe('Nothing to count in this period.');
    const named = figureDisplay(
      { key: 'win', label: 'Votes on the winning side', value: Number.NaN, unit: 'percent', reason: 'dashboardFramework.na.noVotes' },
      english,
    );
    expect(named.value).toBe('n/a');
    expect(named.reason).toBe('No votes were held in this period.');
    expect(figureDisplay({ key: 'k', label: 'L', value: 0, unit: 'count' }, english)).toEqual({ value: '0', reason: null });
  });
});

describe('copy and citation text', () => {
  it('writes a figure as "<value> <label>, data as of <date>. Source: CIA open data, <page URL>"', () => {
    const text = figureCopyText(
      { key: 'win', label: 'votes on the winning side', value: 99, unit: 'percent' },
      english,
      { date: '2025-12-31', url: dashboardUrl('parties') },
    );
    expect(text).toBe('99% votes on the winning side, data as of December 31, 2025. '
      + 'Source: CIA open data, riksdagsmonitor.com/dashboards/parties.html');
  });

  it('leaves the date out of the copy text when the data date is unknown, never using today\'s date', () => {
    const today = new Intl.DateTimeFormat('en', { dateStyle: 'long' }).format(new Date());
    const text = figureCopyText(
      { key: 'seats', label: 'seats', value: 349, unit: 'count' },
      english,
      { date: null, url: dashboardUrl('parties') },
    );
    expect(text).toBe('349 seats. Source: CIA open data, riksdagsmonitor.com/dashboards/parties.html');
    expect(text).not.toContain(today);
  });

  it('builds the citation from the dashboard name, the data date and the slug', () => {
    expect(citationText(english, { name: 'Parties', date: '2025-12-31', url: dashboardUrl('parties') })).toBe(
      'How to cite this: Riksdagsmonitor, “Parties” dashboard, data as of December 31, 2025, '
      + 'riksdagsmonitor.com/dashboards/parties.html',
    );
  });

  it('quotes the Politician page at the site root, where it lives (US-0106 U12)', () => {
    expect(dashboardUrl('politician')).toBe('riksdagsmonitor.com/politician-dashboard.html');
  });
});
