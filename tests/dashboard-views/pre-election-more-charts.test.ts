/**
 * @file tests/dashboard-views/pre-election-more-charts.test.ts
 * @description The "More charts" view kept on the Pre-election page
 * (US-0106 U14, US13.1, AC13.1.4), its own framework view in its own
 * section (ADR-002): "What happens in the last year before an election?",
 * the votes per quarter of each election year, one line per election year,
 * with the documents in its table. The data has no July–September in any
 * election year, so that quarter is a gap; the first election year holds
 * October–December only and the newest runs to June. The counts are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { preElectionQuartersView } from '../../src/browser/dashboard-views/existing/pre-election-quarters.js';
import { PRE_ELECTION_SOURCES } from '../../src/browser/dashboard-views/summaries/pre-election.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

/** 2002 holds October–December only, 2026 January–June; no year has July–September. */
const quarters = preElectionQuartersView.prepare!({
  quarters: rows('year,quarter,votes,documents', [
    '2002,4,80,3200', '2006,1,200,1500', '2006,2,160,400', '2006,4,60,2500', '2026,1,210,470', '2026,2,230,300',
  ]),
});

function built(): ViewResult {
  const options = preElectionQuartersView.periods(quarters, CONTEXT);
  const result = preElectionQuartersView.build(quarters, options[0]!.id, CONTEXT);
  if (result.empty) throw new Error('no data');
  return result;
}

describe('preElectionQuartersView — the last year before an election', () => {
  it('draws one line per election year over the quarters in order, a missing quarter as a gap', () => {
    const result = built();
    expect(result.chart).toMatchObject({ type: 'line', unit: 'count' });
    expect(result.chart.labels).toEqual(['January–March', 'April–June', 'July–September', 'October–December']);
    expect(result.chart.series).toEqual([
      { label: '2002 (October–December only)', data: [null, null, null, 80] },
      { label: '2006', data: [200, 160, null, 60] },
      { label: '2026 (January–June only)', data: [210, 230, null, null] },
    ]);
    expect(result.explainer).toBe('Votes in the chamber per quarter of each election year since 2002; the table also lists the documents. '
      + 'The data has no July–September figures for any election year, so that quarter is a gap. '
      + '2002 holds October–December only, and 2026 runs to June.');
    expect(Object.values(preElectionQuartersView.sources)[0]?.path).toBe(PRE_ELECTION_SOURCES.quarters.path);
  });

  it('lists the votes and documents of every quarter in the table', () => {
    const table = built().table!;
    expect(table.columns).toEqual(['Election year', 'Quarter', 'Votes', 'Documents']);
    expect(table.rows[0]).toEqual(['2002', 'October–December', 80, 3200]);
    expect(table.rows).toHaveLength(6);
    expect(table.columnUnits).toEqual([null, null, 'count', 'count']);
  });

  it('is titled with the board\'s question', () => {
    expect(built().finding).toBe('What happens in the last year before an election?');
    expect(built().finding).toBe(CONTEXT.text('dashboardViews.preElectionQuarters.title'));
  });

  it('is empty without data', () => {
    const none = preElectionQuartersView.prepare!({ quarters: [] });
    expect(preElectionQuartersView.periods(none, CONTEXT)).toEqual([]);
    expect(preElectionQuartersView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
  });
});
