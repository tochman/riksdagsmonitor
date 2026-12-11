/**
 * @module DashboardViews/CloseVotesSessions
 * @description "How many votes were close in each session?" (US-0106 U5,
 * US4.1, AC4.1.4): the "More charts" view on the Close votes page, in its
 * own framework section (ADR-002). One bar per session with full
 * vote-by-vote records (2002/03 to 2013/14 in the export), oldest first,
 * each valued at the session's close votes, those won by fewer than 10
 * votes, with the value beside the bar. The later sessions hold 1 to 46
 * recorded votes, too few for the count to mean much, so they are left out
 * (settled at plan approval, open point 3). The table lists each session's
 * recorded votes, close votes and their share, to one decimal.
 *
 * It reads the prepared `close-votes-sessions.csv`. The board's line under
 * the question is a fixed text in the page (`closeVotesSessions.lead`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../dashboard-framework/types.js';
import { singlePeriod } from './existing/common.js';
import { viewKey } from './shared.js';
import { CLOSE_MARGIN, FULL_RECORDS_VOTES, SUMMARY_SOURCES, parseCloseVotesSessions, type SessionVotes } from './summaries.js';

const ID = 'close-votes-sessions';
const key = (name: string): string => viewKey(ID, name);

/** What the view reads: the sessions with full records, oldest first. */
export interface CloseVotesSessionsData {
  readonly sessions: readonly SessionVotes[];
}

function prepare(tables: LoadedTables): CloseVotesSessionsData {
  const sessions = parseCloseVotesSessions(tables.sessions ?? [])
    .filter((s) => s.fullRecords)
    .sort((a, b) => a.session.localeCompare(b.session));
  return { sessions };
}

/** The share of a session's votes that were close, 0–100 to one decimal; `null` without votes. */
function closeShare(session: SessionVotes): number | null {
  return session.votes > 0 ? Math.round((session.closeVotes / session.votes) * 1000) / 10 : null;
}

function build(data: CloseVotesSessionsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { sessions } = data;
  if (sessions.length === 0) return { empty: true };
  const { text } = context;
  const first = sessions[0]!.session;
  const last = sessions.at(-1)!.session;
  const labels = sessions.map((s) => s.session);
  const heading = text(key('table.session'));
  const na = text('dashboardFramework.na.value');
  return {
    finding: text(key('title')),
    figures: [],
    chart: {
      type: 'bar',
      labels,
      series: [{ label: text(key('series')), data: sessions.map((s) => s.closeVotes) }],
      unit: 'count',
      horizontal: true,
      valuesBesideBars: true,
      labelHeading: heading,
    },
    explainer: text(key('explainer'), { margin: CLOSE_MARGIN, first, last, min: FULL_RECORDS_VOTES }),
    table: {
      caption: text(key('table.caption'), { first, last }),
      columns: [heading, text(key('table.votes')), text(key('table.close')), text(key('table.share'))],
      rows: sessions.map((s) => [s.session, s.votes, s.closeVotes, closeShare(s) ?? na]),
      columnUnits: [null, 'count', 'count', 'percent'],
    },
  };
}

/** The session-by-session view of the Close votes page. */
export const closeVotesSessionsView: DashboardView<CloseVotesSessionsData> = {
  id: ID,
  slug: 'close-votes',
  sources: { sessions: SUMMARY_SOURCES.closeVotesSessions },
  prepare,
  periods: (data, context) => singlePeriod(data.sessions.length > 0, context.text),
  build,
};
