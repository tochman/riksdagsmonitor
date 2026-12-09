/**
 * @file tests/dashboard-views/close-votes.test.ts
 * @description The free Close votes dashboard's main view (US-0106 U5,
 * US4.1, AC4.1.1–AC4.1.4), as its refined board draws it: one bar per vote
 * for the closest votes of the chosen session, smallest margin first, each
 * labelled "{title} ({report}), {date}" with the margin beside it and
 * "yes N, no N" as its detail; a finding that counts the votes decided by a
 * single vote, with plural forms, or names the closest margin when there is
 * none; no period picker, key figures, summary, comparison or drill-down
 * (FR3.1). Every table row links to the vote on data.riksdagen.se, or to the
 * article that reports it. The ballots are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import type { LoadedTables, LoadResult, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import { closeVotesView, createCloseVotesView } from '../../src/browser/dashboard-views/close-votes.js';
import { closeVotesSessionsView } from '../../src/browser/dashboard-views/close-votes-sessions.js';
import { RIKSDAGEN_URLS } from '../../src/browser/shared/analytics/search.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };
const HEADER = 'session,rank,vote_id,ballot_id,committee_report,title,vote_date,yes,no,margin';
const PERIOD = 'session:2013/14';

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

/** Out of order on purpose: two votes decided by a single vote, then a margin of 3. */
const LINES = [
  '2013/14,3,C:SAKFRÅGAN,C,TU17,Luftartsfrågor,2014-06-17,159,156,3',
  '2013/14,1,A:SAKFRÅGAN,A,FiU14,Viss kreditgivning till konsumenter,2014-04-10,141,140,1',
  '2013/14,2,B:SAKFRÅGAN,B,FiU15,Höjd skiktgräns,2013-10-24,153,154,1',
];
const SESSIONS_HEADER = 'session,votes,close_votes,full_records,left_out,left_out_report,left_out_yes,left_out_no,left_out_abstain';
const SESSIONS = rows(SESSIONS_HEADER, ['2012/13,431,6,1,0,,,,', '2013/14,488,6,1,12,FiU18,21,18,268']);
const TABLES: LoadedTables = { votes: rows(HEADER, LINES), sessions: SESSIONS };

function built(tables: LoadedTables = TABLES, view = closeVotesView): ViewResult {
  const result = view.build(view.prepare!(tables), PERIOD, CONTEXT);
  if (result.empty) throw new Error('no data');
  return result;
}

const DATES = parseDataDates({ files: { 'close-votes.csv': { asOf: '2014-06-25', source: 'x.csv', rule: 'newest-record' } } });

function render(load: () => Promise<LoadResult>): Promise<HTMLElement> {
  vi.stubGlobal('Chart', undefined);
  const container = document.createElement('section');
  container.innerHTML = '<h2 data-rm-part="heading">Close votes</h2>';
  document.body.append(container);
  return renderDashboard(closeVotesView, container, {
    text: CONTEXT.text,
    lang: 'en',
    load,
    loadDates: async () => DATES,
    location: { href: 'https://riksdagsmonitor.com/dashboards/close-votes.html', search: '' },
    history: { replaceState: vi.fn() },
  }).then(() => container);
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('closeVotesView — the free Close votes board', () => {
  it('has no period picker: it offers only the session in the file, so there is nothing to pick', async () => {
    const data = closeVotesView.prepare!(TABLES);
    expect(closeVotesView.periods(data, CONTEXT)).toEqual([{ id: PERIOD, label: 'Session 2013/14' }]);
    const container = await render(async () => ({ ok: true, tables: TABLES }));
    expect(container.querySelector('select')).toBeNull();
  });

  it('draws one bar per vote in rank order, labelled with title, report and date, the margin beside it and yes and no as its detail', () => {
    const { chart } = built();
    expect(chart).toMatchObject({ type: 'bar', unit: 'count', horizontal: true, valuesBesideBars: true, labelHeading: 'Matter' });
    expect(chart.labels).toEqual([
      'Viss kreditgivning till konsumenter (FiU14), Apr 10, 2014',
      'Höjd skiktgräns (FiU15), Oct 24, 2013',
      'Luftartsfrågor (TU17), Jun 17, 2014',
    ]);
    expect(chart.series).toEqual([{ label: 'Margin', data: [1, 1, 3] }]);
    expect(chart.details).toEqual(['yes 141, no 140', 'yes 153, no 154', 'yes 159, no 156']);
  });

  it('counts the votes decided by a single vote in the finding, with plural forms, and names the closest margin when there is none', () => {
    expect(built().finding).toBe('In 2013/14, two votes were decided by a single vote');
    expect(built({ votes: rows(HEADER, LINES.slice(0, 2)) }).finding).toBe('In 2013/14, one vote was decided by a single vote');
    expect(built({ votes: rows(HEADER, [LINES[0]!]) }).finding).toBe('In 2013/14, the closest vote was decided by 3 votes');
    const many = Array.from({ length: 12 }, (_v, i) => `2013/14,${i + 1},V${i},V${i},FiU${i},Titel,2014-01-0${(i % 9) + 1},150,149,1`);
    expect(built({ votes: rows(HEADER, many) }).finding).toBe('In 2013/14, 12 votes were decided by a single vote');
  });

  it('has no key figures, summary, comparison or drill-down (AC4.1.1)', () => {
    const result = built();
    expect(result.figures).toEqual([]);
    expect(result.summary).toBeUndefined();
    expect(result.comparison).toBeUndefined();
    expect(result.drill).toBeUndefined();
  });

  it('links every table row to the vote on data.riksdagen.se, or to the article that reports it', () => {
    const table = built().table!;
    expect(table.columns).toEqual(['Matter', 'Date', 'Yes', 'No', 'Margin']);
    expect(table.rows).toEqual([
      [{ text: 'Viss kreditgivning till konsumenter (FiU14)', href: RIKSDAGEN_URLS.vote('A') }, '2014-04-10', 141, 140, 1],
      [{ text: 'Höjd skiktgräns (FiU15)', href: RIKSDAGEN_URLS.vote('B') }, '2013-10-24', 153, 154, 1],
      [{ text: 'Luftartsfrågor (TU17)', href: RIKSDAGEN_URLS.vote('C') }, '2014-06-17', 159, 156, 3],
    ]);
    const withArticle = createCloseVotesView({ articleUrls: new Map([['B:SAKFRÅGAN', '/news/2013-10-25-skatt-en.html']]) });
    expect(built(TABLES, withArticle).table!.rows[1]![0]).toEqual({ text: 'Höjd skiktgräns (FiU15)', href: '/news/2013-10-25-skatt-en.html' });
  });

  it('writes the chart note from the text keys and the data date from the dates file', async () => {
    expect(built().explainer).toBe('The closest votes of session 2013/14, the newest session with full vote-by-vote records, '
      + 'smallest margin first. Each bar is the margin; yes against no beside it. Equal margins are listed newest first. '
      + 'Votes where fewer than half the members voted yes or no are left out (12 this session); '
      + 'the closest, FiU18 (21–18), had 268 members abstaining. '
      + 'The data date is the last vote of session 2013/14. Later sessions hold too few recorded votes to rank.');
    // A session with no left-out vote has no left-out sentence.
    const none = rows(SESSIONS_HEADER, ['2013/14,488,6,1,0,,,,']);
    expect(built({ votes: TABLES.votes!, sessions: none }).explainer).not.toContain('left out');
    const container = await render(async () => ({ ok: true, tables: TABLES }));
    expect(container.querySelector('[data-rm-part="data-date"]')?.textContent).toBe('Data as of June 25, 2014.');
    expect(container.querySelector('[data-rm-part="explainer"] p')?.textContent).toContain('session 2013/14');
  });

  it('gives the empty result without data, or for another session', () => {
    const none = closeVotesView.prepare!({ votes: [] });
    expect(closeVotesView.periods(none, CONTEXT)).toEqual([]);
    expect(closeVotesView.build(none, PERIOD, CONTEXT)).toEqual({ empty: true });
    expect(closeVotesView.build(closeVotesView.prepare!(TABLES), 'session:2024/25', CONTEXT)).toEqual({ empty: true });
  });

  it('gives the framework\'s failed state, with Try again, when the file does not load', async () => {
    const container = await render(async () => ({ ok: false, reason: 'HTTP 500', file: '/cia-data/summaries/close-votes.csv' }));
    expect(container.querySelector('[data-rm-part="status"]')?.textContent).toBe('The data could not be loaded. Try again.');
    expect(container.querySelector('[data-testid="dashboard-retry"]')).not.toBeNull();
    expect(container.querySelector('[data-rm-part="heading"]')?.textContent).toBe('Close votes');
  });

  it('reads the prepared files only: the closest votes and the session counts (for the left-out note), and the counts in the "More charts" view', () => {
    const paths = (sources: Readonly<Record<string, { path: string }>>): string[] => Object.values(sources).map((s) => s.path);
    expect(paths(closeVotesView.sources)).toEqual(['/cia-data/summaries/close-votes.csv', '/cia-data/summaries/close-votes-sessions.csv']);
    expect(paths(closeVotesSessionsView.sources)).toEqual(['/cia-data/summaries/close-votes-sessions.csv']);
    expect(closeVotesView.fullSource?.path).toBe('/cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv');
  });
});
