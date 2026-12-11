/**
 * @file tests/dashboard-views/government-alignment.test.ts
 * @description The free Government alignment dashboard's main view (US-0106
 * U6, US5.1, AC5.1.1, AC5.1.2), as its refined board draws it: one bar per
 * party for the session in the prepared file (2013/14), highest share first
 * and equal shares in party-code order, labelled with the full party name and
 * code, with the whole percent beside each bar; a finding that compares the
 * opposition party that sided with the government most often with the
 * largest opposition party, or names the one party when they are the same;
 * a chart note naming the session and the government parties from the data;
 * no period picker, key figures, summary, comparison or drill-down (FR3.1).
 * The fixture rows are the real 2013/14 counts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import { parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import type { LoadedTables, LoadResult, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { governmentAlignmentView } from '../../src/browser/dashboard-views/government-alignment.js';
import { governmentAlignmentTermsView } from '../../src/browser/dashboard-views/government-alignment-terms.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };
const HEADER = 'session,party,with_government,counted,ballots_counted,in_government,seats';
const PERIOD = 'session:2013/14';

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

/** The real 2013/14 rows, by party code as the file holds them. */
const LINES = [
  '2013/14,C,479,479,479,1,23',
  '2013/14,KD,479,479,479,1,19',
  '2013/14,L,479,479,479,1,24',
  '2013/14,M,479,479,479,1,107',
  '2013/14,MP,216,417,479,0,25',
  '2013/14,S,236,449,479,0,112',
  '2013/14,SD,265,437,479,0,20',
  '2013/14,V,140,376,479,0,19',
];
const TABLES: LoadedTables = { summary: rows(HEADER, LINES) };

function built(tables: LoadedTables = TABLES): ViewResult {
  const result = governmentAlignmentView.build(governmentAlignmentView.prepare!(tables), PERIOD, CONTEXT);
  if (result.empty) throw new Error('no data');
  return result;
}

const DATES = parseDataDates({ files: { 'government-alignment.csv': { asOf: '2014-06-25', source: 'x.csv', rule: 'newest-record' } } });

function render(load: () => Promise<LoadResult>): Promise<HTMLElement> {
  vi.stubGlobal('Chart', undefined);
  const container = document.createElement('section');
  container.innerHTML = '<h2 data-rm-part="heading">Government alignment</h2>';
  document.body.append(container);
  return renderDashboard(governmentAlignmentView, container, {
    text: CONTEXT.text,
    lang: 'en',
    load,
    loadDates: async () => DATES,
    location: { href: 'https://riksdagsmonitor.com/dashboards/government-alignment.html', search: '' },
    history: { replaceState: vi.fn() },
  }).then(() => container);
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('governmentAlignmentView — the free Government alignment board', () => {
  it('has no period picker: it offers only the session in the file, so there is nothing to pick', async () => {
    const data = governmentAlignmentView.prepare!(TABLES);
    expect(governmentAlignmentView.periods(data, CONTEXT)).toEqual([{ id: PERIOD, label: 'Session 2013/14' }]);
    const container = await render(async () => ({ ok: true, tables: TABLES }));
    expect(container.querySelector('select')).toBeNull();
  });

  it('draws one bar per party, highest first and equal shares in code order, with full names and whole percent beside the bars', () => {
    const { chart } = built();
    expect(chart).toMatchObject({ type: 'bar', unit: 'percent', horizontal: true, valuesBesideBars: true, labelHeading: 'Party' });
    expect(chart.labels).toEqual([
      'Centre Party (C)', 'Christian Democrats (KD)', 'Liberals (L)', 'Moderates (M)',
      'Sweden Democrats (SD)', 'Social Democrats (S)', 'Green Party (MP)', 'Left Party (V)',
    ]);
    expect(chart.series).toEqual([{ label: 'Votes with the government in 2013/14', data: [100, 100, 100, 100, 61, 53, 52, 37] }]);
  });

  it('compares the opposition party most often with the government with the largest one, or names one party when they are the same', () => {
    expect(built().finding).toBe('In 2013/14 the Sweden Democrats sided with the government more often than the Social Democrats did');
    // S, the largest opposition party, now sides with the government most often too.
    const same = LINES.map((line) => (line.startsWith('2013/14,S,') ? '2013/14,S,300,449,479,0,112' : line));
    expect(built({ summary: rows(HEADER, same) }).finding)
      .toBe('In 2013/14 the Social Democrats sided with the government most often of the opposition parties');
    // With no opposition party, the finding is the dashboard's name.
    const none = LINES.map((line) => line.replace(/,0,(\d+)$/, ',1,$1'));
    expect(built({ summary: rows(HEADER, none) }).finding).toBe('Government alignment');
  });

  it('has no key figures, summary, comparison or drill-down (AC5.1.1)', () => {
    const result = built();
    expect(result.figures).toEqual([]);
    expect(result.summary).toBeUndefined();
    expect(result.comparison).toBeUndefined();
    expect(result.drill).toBeUndefined();
  });

  it('gives the share to one decimal, the votes with the government and the votes counted in the table', () => {
    const table = built().table!;
    expect(table.caption).toBe('Each party’s votes with the government in session 2013/14');
    expect(table.columns).toEqual(['Party', 'Share of votes with the government', 'Votes with the government', 'Votes counted']);
    expect(table.columnUnits).toEqual([null, 'percent', 'count', 'count']);
    expect(table.rows).toEqual([
      ['Centre Party (C)', 100, 479, 479],
      ['Christian Democrats (KD)', 100, 479, 479],
      ['Liberals (L)', 100, 479, 479],
      ['Moderates (M)', 100, 479, 479],
      ['Sweden Democrats (SD)', 60.6, 265, 437],
      ['Social Democrats (S)', 52.6, 236, 449],
      ['Green Party (MP)', 51.8, 216, 417],
      ['Left Party (V)', 37.2, 140, 376],
    ]);
  });

  it('names the session and the government parties (largest first) in the chart note, and the votes counted after the data date', async () => {
    expect(built().explainer).toBe('Share of votes in session 2013/14 where each party voted with the government parties '
      + '(M, L, C and KD). That is the newest session with full vote-by-vote records. '
      + 'The data date is the last vote of session 2013/14 (479 votes). Later sessions hold too few recorded votes to count.');
    const container = await render(async () => ({ ok: true, tables: TABLES }));
    expect(container.querySelector('[data-rm-part="data-date"]')?.textContent).toBe('Data as of June 25, 2014.');
    expect(container.querySelector('[data-rm-part="heading"]')?.textContent)
      .toBe('In 2013/14 the Sweden Democrats sided with the government more often than the Social Democrats did');
  });

  it('gives the empty result without data, or for another session', () => {
    const none = governmentAlignmentView.prepare!({ summary: [] });
    expect(governmentAlignmentView.periods(none, CONTEXT)).toEqual([]);
    expect(governmentAlignmentView.build(none, PERIOD, CONTEXT)).toEqual({ empty: true });
    expect(governmentAlignmentView.build(governmentAlignmentView.prepare!(TABLES), 'session:2024/25', CONTEXT)).toEqual({ empty: true });
  });

  it('gives the framework\'s failed state, with Try again, when the file does not load', async () => {
    const container = await render(async () => ({ ok: false, reason: 'HTTP 500', file: '/cia-data/summaries/government-alignment.csv' }));
    expect(container.querySelector('[data-rm-part="status"]')?.textContent).toBe('The data could not be loaded. Try again.');
    expect(container.querySelector('[data-testid="dashboard-retry"]')).not.toBeNull();
    expect(container.querySelector('[data-rm-part="heading"]')?.textContent).toBe('Government alignment');
  });

  it('reads the prepared files only: the session file, and the terms file in the "More charts" view', () => {
    const paths = (sources: Readonly<Record<string, { path: string }>>): string[] => Object.values(sources).map((s) => s.path);
    expect(paths(governmentAlignmentView.sources)).toEqual(['/cia-data/summaries/government-alignment.csv']);
    expect(paths(governmentAlignmentTermsView.sources)).toEqual(['/cia-data/summaries/government-alignment-terms.csv']);
    expect(governmentAlignmentView.fullSource?.path).toBe('/cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv');
  });
});
