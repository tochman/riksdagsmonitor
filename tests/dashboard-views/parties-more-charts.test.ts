/**
 * @file tests/dashboard-views/parties-more-charts.test.ts
 * @description The three "More charts" kept on the Parties page (US-0106 U8,
 * US7.1, AC7.1.3), each its own framework view in its own section
 * (ADR-002): each party's winning share year by year since 2002, each
 * party's presence year by year from the Attendance page's prepared file,
 * and the change in each party's winning share over the last three years.
 * Each is titled with the board's question and is empty without data.
 * Fixture tables are the prepared files' rows with made-up values.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { DashboardView, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { partiesGainingView } from '../../src/browser/dashboard-views/existing/parties-gaining.js';
import { partiesHistoryView } from '../../src/browser/dashboard-views/existing/parties-history.js';
import { partiesPresenceView } from '../../src/browser/dashboard-views/existing/parties-presence.js';
import { SUMMARY_SOURCES } from '../../src/browser/dashboard-views/summaries.js';
import { PARTIES_SOURCES } from '../../src/browser/dashboard-views/summaries/parties.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

function built<D>(view: DashboardView<D>, data: D): ViewResult {
  const period = view.periods(data, CONTEXT)[0];
  if (!period) throw new Error(`${view.id}: no period`);
  const result = view.build(data, period.id, CONTEXT);
  if (result.empty) throw new Error(`${view.id}: no data`);
  return result;
}

const PERFORMANCE_HEADER = 'year,party,votes_held,votes_won,winning_share,participation,member_votes,members,in_government';
const performance = rows(PERFORMANCE_HEADER, [
  '2001,M,100,40,40,80,100,70,no',
  '2002,M,100,50,50,80,100,70,no', '2002,S,100,90,90,80,100,100,yes',
  '2003,M,100,55,55,80,100,70,no', '2003,S,100,85,85,80,100,100,yes',
  '2004,M,100,60,60,80,100,70,no', '2004,S,100,80,80,80,100,100,yes', '2004,SD,100,30,30,80,100,20,no',
  '2005,M,100,99.115,99.115,80,100,70,yes', '2005,S,100,52.4336,52.4336,80,100,100,no', '2005,SD,100,74.115,74.115,80,100,20,no',
  '2005,C,100,52.2124,52.2124,80,100,24,no',
]);

const attendance = rows('year,party,votes,absent,present_share', [
  '2024,M,1000,100,90', '2024,S,2000,400,80',
  '2025,M,1000,150,85', '2025,S,2000,300,85',
]);

describe('partiesHistoryView — winning share per party since 2002', () => {
  const data = partiesHistoryView.prepare!({ performance });

  it('draws one line per party, oldest year first from 2002, with a gap before a party has data', () => {
    const result = built(partiesHistoryView, data);
    expect(result.chart).toMatchObject({ type: 'line', unit: 'percent', labels: ['2002', '2003', '2004', '2005'] });
    expect(result.chart.series).toEqual([
      { label: 'Centre Party (C)', data: [null, null, null, 52.2] },
      { label: 'Moderates (M)', data: [50, 55, 60, 99.1] },
      { label: 'Social Democrats (S)', data: [90, 85, 80, 52.4] },
      { label: 'Sweden Democrats (SD)', data: [null, null, 30, 74.1] },
    ]);
    expect(Object.values(partiesHistoryView.sources)[0]).toEqual(PARTIES_SOURCES.performance);
  });

  it('is titled with the board\'s question and names its years and export', () => {
    const result = built(partiesHistoryView, data);
    expect(result.finding).toBe('How has each party done since 2002?');
    expect(result.explainer).toBe('Share of votes each party was on the winning side of, 2002 to 2005. '
      + 'A year with no data for a party is a gap. Source: the party performance export (ballots_won, total_ballots).');
  });

  it('is empty without data', () => {
    const none = partiesHistoryView.prepare!({ performance: [] });
    expect(partiesHistoryView.periods(none, CONTEXT)).toEqual([]);
    expect(partiesHistoryView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
  });
});

describe('partiesPresenceView — presence per party, year by year', () => {
  const data = partiesPresenceView.prepare!({ attendance });

  it('draws one line per party from the Attendance page\'s prepared file', () => {
    expect(Object.values(partiesPresenceView.sources)).toEqual([SUMMARY_SOURCES.attendance]);
    const result = built(partiesPresenceView, data);
    expect(result.chart).toMatchObject({ type: 'line', unit: 'percent', labels: ['2024', '2025'] });
    expect(result.chart.series).toEqual([
      { label: 'Moderates (M)', data: [90, 85] },
      { label: 'Social Democrats (S)', data: [80, 85] },
    ]);
  });

  it('is titled with the board\'s question and names its years and export', () => {
    const result = built(partiesPresenceView, data);
    expect(result.finding).toBe('How often is each party present?');
    expect(result.explainer).toBe('Share of the votes each party’s members were present for, 2024 to 2025. '
      + 'Source: the yearly party votes export (vote_count, absent).');
  });

  it('is empty without data', () => {
    const none = partiesPresenceView.prepare!({ attendance: [] });
    expect(partiesPresenceView.periods(none, CONTEXT)).toEqual([]);
    expect(partiesPresenceView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
  });
});

describe('partiesGainingView — who is gaining ground', () => {
  const data = partiesGainingView.prepare!({ performance });

  it('draws one bar per party with the change in points over the last three years, largest gain first', () => {
    const result = built(partiesGainingView, data);
    expect(result.chart).toMatchObject({ type: 'bar', horizontal: true, unit: 'score', valuesBesideBars: true });
    expect(result.chart.labels).toEqual(['Moderates (M)', 'Social Democrats (S)']);
    expect(result.chart.series).toEqual([{ label: 'Change 2002 to 2005, in percentage points', data: [49.1, -37.6] }]);
    expect(Object.values(partiesGainingView.sources)[0]).toEqual(PARTIES_SOURCES.performance);
  });

  it('is titled with the board\'s question, and tables both years and the change with one decimal', () => {
    const result = built(partiesGainingView, data);
    expect(result.finding).toBe('Who is gaining ground?');
    expect(result.explainer).toBe('Change in each party’s share of votes won from 2002 to 2005, in percentage points. '
      + 'Parties without a share in both years are left out. Source: the party performance export (ballots_won, total_ballots).');
    expect(result.table?.columns).toEqual(['Party', '2002', '2005', 'Change (points)']);
    expect(result.table?.rows).toEqual([['Moderates (M)', 50, 99.1, 49.1], ['Social Democrats (S)', 90, 52.4, -37.6]]);
  });

  it('is empty without data, or without a year three years before the newest', () => {
    const none = partiesGainingView.prepare!({ performance: [] });
    expect(partiesGainingView.periods(none, CONTEXT)).toEqual([]);
    expect(partiesGainingView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
    const short = partiesGainingView.prepare!({ performance: rows(PERFORMANCE_HEADER, ['2025,M,100,50,50,80,100,70,no']) });
    expect(partiesGainingView.build(short, 'all', CONTEXT)).toEqual({ empty: true });
  });
});
