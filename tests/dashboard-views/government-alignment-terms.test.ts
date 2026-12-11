/**
 * @file tests/dashboard-views/government-alignment-terms.test.ts
 * @description "How has each party's alignment changed term by term?"
 * (US-0106 U6, US5.1): the "More charts" view on the Government alignment
 * page, its own framework view in its own section. One line per party across
 * the terms with full vote-by-vote records, oldest first, each value the
 * share of votes with the government to one decimal; a term a party has no
 * row for is a gap, never 0. The table lists each term's share, votes with
 * the government and votes counted per party; the note says which terms are
 * shown and how the government changed between them. The counts are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { governmentAlignmentTermsView } from '../../src/browser/dashboard-views/government-alignment-terms.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };
const HEADER = 'term,party,with_government,counted,ballots_counted,in_government,seats,full_records';

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

/**
 * Out of order on purpose. S governs alone in 2002–2006, M and C from 2006 to
 * 2014; SD has no 2002–2006 row; 2014–2018 has too few votes to be shown.
 */
const LINES = [
  '2006–2010,M,300,300,300,1,96,1',
  '2002–2006,S,400,400,400,1,144,1',
  '2006–2010,C,300,300,300,1,29,1',
  '2002–2006,M,200,400,400,0,55,1',
  '2006–2010,S,100,300,300,0,130,1',
  '2002–2006,C,250,400,400,0,22,1',
  '2006–2010,SD,150,200,300,0,20,1',
  '2010–2014,M,500,500,500,1,107,1',
  '2010–2014,C,500,500,500,1,23,1',
  '2010–2014,S,250,500,500,0,112,1',
  '2010–2014,SD,300,400,500,0,20,1',
  '2014–2018,S,49,49,49,1,113,0',
];
const data = governmentAlignmentTermsView.prepare!({ terms: rows(HEADER, LINES) });

function built(): ViewResult {
  const result = governmentAlignmentTermsView.build(data, governmentAlignmentTermsView.periods(data, CONTEXT)[0]!.id, CONTEXT);
  if (result.empty) throw new Error('no data');
  return result;
}

describe('governmentAlignmentTermsView — alignment term by term', () => {
  it('draws one line per party across the full-record terms, oldest first, in the newest term\'s order, with gaps for missing rows', () => {
    const { chart } = built();
    expect(chart).toMatchObject({ type: 'line', unit: 'percent', labelHeading: 'Term' });
    expect(chart.labels).toEqual(['2002–2006', '2006–2010', '2010–2014']);
    expect(chart.series).toEqual([
      { label: 'Centre Party (C)', data: [62.5, 100, 100] },
      { label: 'Moderates (M)', data: [50, 100, 100] },
      { label: 'Sweden Democrats (SD)', data: [null, 75, 75] },
      { label: 'Social Democrats (S)', data: [100, 33.3, 50] },
    ]);
  });

  it('lists each term\'s share, votes with the government and votes counted per party in the table', () => {
    const table = built().table!;
    expect(table.caption).toBe('Each party’s share of votes with the government per term, 2002–2006 to 2010–2014');
    expect(table.columns).toEqual(['Term', 'Party', 'Share of votes with the government', 'Votes with the government', 'Votes counted']);
    expect(table.columnUnits).toEqual([null, null, 'percent', 'count', 'count']);
    expect(table.rows).toEqual([
      ['2002–2006', 'Centre Party (C)', 62.5, 250, 400],
      ['2002–2006', 'Moderates (M)', 50, 200, 400],
      ['2002–2006', 'Social Democrats (S)', 100, 400, 400],
      ['2006–2010', 'Centre Party (C)', 100, 300, 300],
      ['2006–2010', 'Moderates (M)', 100, 300, 300],
      ['2006–2010', 'Sweden Democrats (SD)', 75, 150, 200],
      ['2006–2010', 'Social Democrats (S)', 33.3, 100, 300],
      ['2010–2014', 'Centre Party (C)', 100, 500, 500],
      ['2010–2014', 'Moderates (M)', 100, 500, 500],
      ['2010–2014', 'Sweden Democrats (SD)', 75, 300, 400],
      ['2010–2014', 'Social Democrats (S)', 50, 250, 500],
    ]);
  });

  it('has the board\'s title and line, and says which terms are shown and how the government changed between them', () => {
    const result = built();
    expect(result.finding).toBe('How has each party’s alignment changed term by term?');
    expect(CONTEXT.text('dashboardViews.governmentAlignmentTerms.lead')).toBe('Share of votes with the government, per term since 2002.');
    expect(result.explainer).toBe('Each party’s share of votes with the government per term, from 2002–2006 to 2010–2014: '
      + 'the terms with full vote-by-vote records (200 counted votes or more). Later terms hold too few counted votes and are left out. '
      + 'Government parties: S alone in 2002–2006; M and C in 2006–2014.');
    expect(result.figures).toEqual([]);
  });

  it('gives the empty result and no period without a full-record term', () => {
    const none = governmentAlignmentTermsView.prepare!({ terms: rows(HEADER, [LINES.at(-1)!]) });
    expect(governmentAlignmentTermsView.periods(none, CONTEXT)).toEqual([]);
    expect(governmentAlignmentTermsView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
    const empty = governmentAlignmentTermsView.prepare!({ terms: [] });
    expect(governmentAlignmentTermsView.build(empty, 'all', CONTEXT)).toEqual({ empty: true });
  });
});
