/**
 * @file tests/dashboard-views/committee-workload.test.ts
 * @description The "Committee workload" view (U5, US5.4) over U3's fixtures.
 * U3's `committeeWorkload` gives, for 2025, FIU 100 received and 1 reported
 * (FiU23, counted once), TU 30 and 0, SOU 0 and 1; for 2024, FIU 125 (FiU and
 * FIU together) and 1 reported, SOU 80 and 0 (AC5.4.1).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import { committeeWorkloadView } from '../../src/browser/dashboard-views/committee-workload.js';
import type { ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { echoText, emptyTables, fixtureTables } from '../dashboard-framework/helpers.js';

const CONTEXT = { text: echoText, lang: 'en' };
const tables = fixtureTables({
  documents: ['analytics', 'annual-committee-documents.csv'],
  decisions: ['analytics', 'committee-decisions.csv'],
});
const data = committeeWorkloadView.prepare!(tables);

function build(period: string): ViewResult {
  const result = committeeWorkloadView.build(data, period, CONTEXT);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

describe('committeeWorkloadView', () => {
  it('offers the years in the data, so the newest is shown first', () => {
    expect(committeeWorkloadView.periods(data, CONTEXT).map((o) => o.id)).toEqual(['2011', '2024', '2025']);
  });

  it('gives matters received and reports delivered per committee for the chosen year (AC5.4.1)', () => {
    const result = build('2025');
    expect(result.chart.labels).toEqual(['FIU', 'TU', 'SOU']);
    expect(result.chart.series.map((s) => [s.label, s.data])).toEqual([
      ['dashboardFramework.labels.received', [100, 30, 0]],
      ['dashboardFramework.labels.reported', [1, 0, 1]],
    ]);
    const earlier = build('2024');
    expect(earlier.chart.labels).toEqual(['FIU', 'SOU']);
    expect(earlier.chart.series[0]?.data).toEqual([125, 80]);
  });

  it('states the busiest committee and the year\'s totals', () => {
    const result = build('2025');
    expect(result.finding).toBe('dashboardViews.committeeWorkload.finding committee=FIU count=100 period=2025');
    expect(result.figures.map((f) => [f.key, f.value])).toEqual([['received', 130], ['reported', 2]]);
    expect(result.explainer).toBe('dashboardViews.committeeWorkload.explainer received=130 reported=2');
  });

  it('loads the yearly document counts first, so the download is the workload table', () => {
    expect(Object.values(committeeWorkloadView.sources)[0]?.path).toBe('/cia-data/distribution_annual_committee_documents.csv');
  });

  it('is empty for a year with no matters, and offers no years without data', () => {
    expect(committeeWorkloadView.build(data, '2019', CONTEXT)).toEqual({ empty: true });
    const none = committeeWorkloadView.prepare!(emptyTables(['documents', 'decisions']));
    expect(committeeWorkloadView.periods(none, CONTEXT)).toEqual([]);
  });

  it('is empty, not "busiest with 0", when the matters received are missing and only reports remain', () => {
    const reportsOnly = committeeWorkloadView.prepare!({ ...tables, documents: [] });
    for (const option of committeeWorkloadView.periods(reportsOnly, CONTEXT)) {
      expect(committeeWorkloadView.build(reportsOnly, option.id, CONTEXT)).toEqual({ empty: true });
    }
    expect(committeeWorkloadView.periods(reportsOnly, CONTEXT).length).toBeGreaterThan(0);
  });
});
