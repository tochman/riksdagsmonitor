/**
 * @file tests/dashboard-views/close-votes-sessions.test.ts
 * @description "How many votes were close in each session?" (US-0106 U5,
 * US4.1, AC4.1.4): the "More charts" view on the Close votes page, in its
 * own framework section. One bar per session with full vote-by-vote records,
 * oldest first, valued at its close votes (a margin under 10) with the value
 * beside it; the thin later sessions are left out (settled at plan approval,
 * open point 3). The table lists each session's votes, close votes and their
 * share. The counts are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { closeVotesSessionsView } from '../../src/browser/dashboard-views/close-votes-sessions.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };
const HEADER = 'session,votes,close_votes,full_records';

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

/** Out of order on purpose; 2016/17 and 2024/25 hold too few votes to have full records. */
const data = closeVotesSessionsView.prepare!({
  sessions: rows(HEADER, [
    '2013/14,488,6,1',
    '2016/17,3,0,0',
    '2002/03,435,10,1',
    '2009/10,334,173,1',
    '2024/25,1,0,0',
  ]),
});

function built(): ViewResult {
  const options = closeVotesSessionsView.periods(data, CONTEXT);
  const result = closeVotesSessionsView.build(data, options[0]!.id, CONTEXT);
  if (result.empty) throw new Error('no data');
  return result;
}

describe('closeVotesSessionsView — the close votes of each session', () => {
  it('draws one bar per session with full records, oldest first, valued at its close votes with the value beside it', () => {
    const { chart } = built();
    expect(chart).toMatchObject({ type: 'bar', unit: 'count', horizontal: true, valuesBesideBars: true, labelHeading: 'Session' });
    expect(chart.labels).toEqual(['2002/03', '2009/10', '2013/14']);
    expect(chart.series).toEqual([{ label: 'Close votes', data: [10, 173, 6] }]);
    expect(chart.details).toBeUndefined();
  });

  it('lists each session\'s votes, close votes and their share in its table', () => {
    const table = built().table!;
    expect(table.columns).toEqual(['Session', 'Votes', 'Close votes', 'Share close']);
    expect(table.columnUnits).toEqual([null, 'count', 'count', 'percent']);
    expect(table.rows).toEqual([['2002/03', 435, 10, 2.3], ['2009/10', 334, 173, 51.8], ['2013/14', 488, 6, 1.2]]);
  });

  it('is titled with the board\'s question and line, and has no key figures', () => {
    const result = built();
    expect(result.finding).toBe('How many votes were close in each session?');
    expect(CONTEXT.text('dashboardViews.closeVotesSessions.lead'))
      .toBe('Votes won by fewer than 10 votes, session by session since 2002/03.');
    expect(result.figures).toEqual([]);
    expect(result.explainer).toContain('from 2002/03 to 2013/14');
  });

  it('gives the empty result without data', () => {
    const none = closeVotesSessionsView.prepare!({ sessions: [] });
    expect(closeVotesSessionsView.periods(none, CONTEXT)).toEqual([]);
    expect(closeVotesSessionsView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
    const thin = closeVotesSessionsView.prepare!({ sessions: rows(HEADER, ['2016/17,3,0,0']) });
    expect(closeVotesSessionsView.build(thin, 'all', CONTEXT)).toEqual({ empty: true });
  });
});
