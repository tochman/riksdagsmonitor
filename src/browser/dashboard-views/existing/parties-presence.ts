/**
 * @module DashboardViews/Existing/PartiesPresence
 * @description "How often is each party present?" (US-0106 U8, US7.1,
 * AC7.1.3, open point 5): a "More charts" view on the Parties page, in its
 * own framework section (ADR-002). One line per party with the share of the
 * votes its members were present for, year by year, from `attendance.csv`,
 * the same prepared file the free Attendance page's yearly chart reads. A
 * party without votes in a year is a gap, never a zero. Shares keep one
 * decimal.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { partyName, viewKey } from '../shared.js';
import { SUMMARY_SOURCES } from '../summaries/common.js';
import { parseAttendanceSummary, presentShare, type PartyVoteYear } from '../summaries/attendance.js';
import { oneDecimal, singlePeriod } from './common.js';
import { partiesOf, yearSpan } from './parties-history.js';

const ID = 'parties-presence';

/** Every party's votes and votes missed per full year. */
export interface PresenceData {
  readonly years: readonly PartyVoteYear[];
}

function build(data: PresenceData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.years.length === 0) return { empty: true };
  const { text } = context;
  const labels = yearSpan(data.years.map((y) => y.year));
  const shares = new Map(data.years.map((y) => [`${y.party}|${y.year}`, presentShare(y.votes, y.absent)]));
  return {
    finding: text(viewKey(ID, 'title')),
    figures: [],
    chart: {
      type: 'line',
      labels: labels.map(String),
      series: partiesOf(data.years).map((party) => ({
        label: partyName(party, text),
        data: labels.map((year) => {
          const share = shares.get(`${party}|${year}`);
          return share === null || share === undefined ? null : oneDecimal(share);
        }),
      })),
      unit: 'percent',
      labelHeading: text('dashboardFramework.labels.year'),
    },
    explainer: text(viewKey(ID, 'explainer'), { first: labels[0]!, last: labels.at(-1)! }),
  };
}

/** The presence view of the Parties page. */
export const partiesPresenceView: DashboardView<PresenceData> = {
  id: ID,
  slug: 'parties',
  sources: { attendance: SUMMARY_SOURCES.attendance },
  prepare: (tables: LoadedTables) => ({ years: parseAttendanceSummary(tables.attendance ?? []) }),
  periods: (data, context) => singlePeriod(data.years.length > 0, context.text),
  build,
};
