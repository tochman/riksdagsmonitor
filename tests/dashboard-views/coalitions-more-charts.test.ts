/**
 * @file tests/dashboard-views/coalitions-more-charts.test.ts
 * @description The two "More charts" kept on the Coalitions page (US-0106
 * U9, US8.1, AC8.1.3), each its own framework view in its own section
 * (ADR-002): every pair of parties as a bar, highest first, with a values
 * table (the framework has no grid chart, open point 2); and, per session,
 * the average agreement between each pair of government parties and each
 * pair of opposition parties (pooled pair comparisons), as two lines. Each
 * is titled with the board's question and is empty without data. Fixture
 * tables are the prepared files' rows, with made-up pair counts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { DashboardView, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { coalitionsBlocsView } from '../../src/browser/dashboard-views/existing/coalitions-blocs.js';
import { coalitionsPairsView } from '../../src/browser/dashboard-views/existing/coalitions-pairs.js';
import { COALITIONS_SOURCES } from '../../src/browser/dashboard-views/summaries/coalitions.js';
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

/** 28 made-up pairs of 8 parties: the share falls by one point per pair, so the order is known. */
const PARTIES = ['C', 'KD', 'L', 'M', 'MP', 'S', 'SD', 'V'];
const PAIR_LINES = PARTIES.flatMap((one, i) => PARTIES.slice(i + 1).map((two) => [one, two] as const))
  .map(([one, two], i) => `${one},${two},1000,${900 - i * 10},${90 - i}`);
const pairs = rows('party1,party2,shared_votes,agreed_votes,share', [...PAIR_LINES].reverse());

const blocs = rows('session,bloc,parties,votes,agreed,share', [
  '2013/14,government,C KD L M,2861,2858,99.8951', '2013/14,opposition,MP S SD V,2777,1903,68.5272',
  '2005/06,opposition,C KD L M MP V,7860,5532,70.3817',
  '2006/07,government,C KD L M,1728,1728,100', '2006/07,opposition,MP S V,798,672,84.2105',
]);

describe('coalitionsPairsView — every pair of parties', () => {
  const data = coalitionsPairsView.prepare!({ pairs });

  it('draws all 28 pairs as bars, highest first, with every pair in its table', () => {
    const result = built(coalitionsPairsView, data);
    expect(result.chart.labels).toHaveLength(28);
    expect(result.chart.labels.slice(0, 3)).toEqual(['C and KD', 'C and L', 'C and M']);
    expect(result.chart.series[0]?.data.slice(0, 3)).toEqual([90, 89, 88]);
    expect(result.chart).toMatchObject({ type: 'bar', horizontal: true, valuesBesideBars: true, unit: 'percent' });
    expect(result.table?.rows).toHaveLength(28);
    expect(result.table?.rows[0]).toEqual(['C and KD', 90, 900, 1000]);
    expect(result.table?.columnUnits).toEqual([null, 'percent', 'count', 'count']);
    expect(Object.values(coalitionsPairsView.sources)).toEqual([COALITIONS_SOURCES.pairs]);
  });

  it('is titled with the board\'s question and names its export and columns', () => {
    const result = built(coalitionsPairsView, data);
    expect(result.finding).toBe('Which parties vote alike, in every pair?');
    expect(result.explainer).toBe('Share of votes where both parties voted the same way, all years together, for all 28 pairs. '
      + 'Source: the coalition alignment export (aligned_votes, shared_votes).');
  });

  it('is empty without data', () => {
    const none = coalitionsPairsView.prepare!({ pairs: [] });
    expect(coalitionsPairsView.periods(none, CONTEXT)).toEqual([]);
    expect(coalitionsPairsView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
  });
});

describe('coalitionsBlocsView — which blocs hold together', () => {
  const data = coalitionsBlocsView.prepare!({ blocs });

  it('draws two lines, government and opposition, per session oldest first, with a gap where a bloc has no value', () => {
    const result = built(coalitionsBlocsView, data);
    expect(result.chart).toMatchObject({ type: 'line', unit: 'percent', labels: ['2005/06', '2006/07', '2013/14'] });
    expect(result.chart.series).toEqual([
      { label: 'Government parties', data: [null, 100, 99.9] },
      { label: 'Opposition parties', data: [70.4, 84.2, 68.5] },
    ]);
    expect(Object.values(coalitionsBlocsView.sources)).toEqual([COALITIONS_SOURCES.blocs]);
  });

  it('names the parties of each side in its table, and is titled with the board\'s question', () => {
    const result = built(coalitionsBlocsView, data);
    expect(result.finding).toBe('Which blocs hold together?');
    expect(result.table?.columns).toEqual(['Session', 'Agreement among government parties', 'Government parties', 'Agreement among opposition parties', 'Opposition parties']);
    expect(result.table?.rows).toEqual([
      ['2005/06', 'n/a', 'n/a', 70.4, 'C, KD, L, M, MP, V'],
      ['2006/07', 100, 'C, KD, L, M', 84.2, 'MP, S, V'],
      ['2013/14', 99.9, 'C, KD, L, M', 68.5, 'MP, S, SD, V'],
    ]);
    expect(result.explainer).toContain('average agreement between each pair of parties on the same side');
    expect(result.explainer).toContain('2005/06 to 2013/14');
    expect(result.explainer).toContain('one-party government');
    expect(result.explainer).not.toContain('every government party');
  });

  it('is empty without data', () => {
    const none = coalitionsBlocsView.prepare!({ blocs: [] });
    expect(coalitionsBlocsView.periods(none, CONTEXT)).toEqual([]);
    expect(coalitionsBlocsView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
  });
});
