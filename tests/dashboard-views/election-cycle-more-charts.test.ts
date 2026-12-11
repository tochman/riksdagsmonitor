/**
 * @file tests/dashboard-views/election-cycle-more-charts.test.ts
 * @description The two "More charts" kept on the Election cycle page
 * (US-0106 U13, US12.1, AC12.1.3), each its own framework view in its own
 * section (ADR-002): each party's winning share half-year by half-year
 * through this term, and the votes per year of the term with one line per
 * term since 2002. Each is titled with the board's question and is empty
 * without data. Party codes are public bodies; the counts are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { DashboardView, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { electionCyclePartiesView } from '../../src/browser/dashboard-views/existing/election-cycle-parties.js';
import { electionCycleTermsView } from '../../src/browser/dashboard-views/existing/election-cycle-terms.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

function built<D>(view: DashboardView<D>, data: D): ViewResult {
  const options = view.periods(data, CONTEXT);
  const result = view.build(data, options[0]!.id, CONTEXT);
  if (result.empty) throw new Error('no data');
  return result;
}

/** S has no value for the first half of 2024; MP's second half of 2024 rests on one quarter. */
const parties = electionCyclePartiesView.prepare!({
  parties: rows('party,year,half,win_share,quarters', [
    'M,2023,2,87,2', 'M,2024,1,86,2', 'MP,2024,2,30,1', 'S,2023,2,65,2',
  ]),
});

/** 2002 is the last year of the 1998–2002 term; 2007 holds January–June only. */
const terms = electionCycleTermsView.prepare!({
  years: rows('year,votes,documents,motions,government_bills,attendance,months', [
    '2002,89,3700,3500,140,89,12',
    '2003,501,4000,3800,190,85,12',
    '2004,532,4300,4100,200,83,12',
    '2005,435,4900,4600,170,81,12',
    '2006,437,4500,2700,180,79,12',
    '2007,320,1900,1500,70,81,6',
  ]),
});

describe('electionCyclePartiesView — each party through the term', () => {
  it('draws one series per party over the half-years in order, a missing half-year as a gap and a one-quarter half-year marked', () => {
    const result = built(electionCyclePartiesView, parties);
    expect(result.chart).toMatchObject({ type: 'line', unit: 'percent' });
    expect(result.chart.labels).toEqual(['2023 H2', '2024 H1', '2024 H2 (one quarter)']);
    expect(result.chart.series).toEqual([
      { label: 'M', data: [87, 86, null] },
      { label: 'MP', data: [null, null, 30] },
      { label: 'S', data: [65, null, null] },
    ]);
  });

  it('says each half-year is the mean of its quarters, for this term only', () => {
    expect(built(electionCyclePartiesView, parties).explainer).toBe(
      'Winning share per party, half-year by half-year, from the second half of 2023 to the second half of 2024. '
      + 'The data gives the share per quarter only, so each half-year is the plain mean of its quarters; '
      + 'the data covers this term only. Unusual values, such as 0%, are shown as the data gives them.');
  });
});

describe('electionCycleTermsView — this term against the ones before', () => {
  it('draws one series per term from year 1 to year 4, the partial first term and the part year marked', () => {
    const result = built(electionCycleTermsView, terms);
    expect(result.chart).toMatchObject({ type: 'line', unit: 'count' });
    expect(result.chart.labels).toEqual(['Year 1', 'Year 2', 'Year 3', 'Year 4']);
    expect(result.chart.series).toEqual([
      { label: '1998–2002 (2002 only)', data: [null, null, null, 89] },
      { label: '2002–2006', data: [501, 532, 435, 437] },
      { label: '2006–2010 (2007: January–June)', data: [320, null, null, null] },
    ]);
  });

  it('lists the votes and the documents of every year of every term in the table', () => {
    const table = built(electionCycleTermsView, terms).table!;
    expect(table.columns).toEqual(['Term', 'Year of the term', 'Votes', 'Documents']);
    expect(table.rows[0]).toEqual(['1998–2002', 'Year 4 (2002)', 89, 3700]);
    expect(table.rows).toHaveLength(6);
    expect(table.columnUnits).toEqual([null, null, 'count', 'count']);
  });
});

describe('the Election cycle "More charts"', () => {
  it('are titled with the board\'s questions', () => {
    expect(built(electionCyclePartiesView, parties).finding).toBe('How does each party behave through the term?');
    expect(built(electionCycleTermsView, terms).finding).toBe('Is this term like the ones before?');
  });

  it('are empty without data', () => {
    const noParties = electionCyclePartiesView.prepare!({ parties: [] });
    expect(electionCyclePartiesView.periods(noParties, CONTEXT)).toEqual([]);
    expect(electionCyclePartiesView.build(noParties, 'all', CONTEXT)).toEqual({ empty: true });
    const noTerms = electionCycleTermsView.prepare!({ years: [] });
    expect(electionCycleTermsView.periods(noTerms, CONTEXT)).toEqual([]);
    expect(electionCycleTermsView.build(noTerms, 'all', CONTEXT)).toEqual({ empty: true });
  });
});
