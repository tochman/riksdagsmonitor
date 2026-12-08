/**
 * @module DashboardViews/Existing/Parties
 * @description The party dashboard's framework section (U5, US4.1): votes
 * cast by each party's members in the chosen year, from the yearly party
 * votes. The finding names the party that cast the most.
 *
 * Deviation from the plan: `distribution_party_performance.csv` has no votes
 * and no years, so the finding comes from `voting/distribution_annual_party_votes.csv`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { yearOptions } from '../../dashboard-framework/periods.js';
import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { cellText, ciaSource, rankDescending, show, viewKey } from '../shared.js';
import { NO_PARTY, partyLabel, prepareRows, rowsOfYear, sumBy, type RowsData } from './common.js';

const ID = 'parties';

function build(data: RowsData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { text } = context;
  const votes = [...sumBy(rowsOfYear(data.rows, periodId), 'party', 'vote_count')].map(([party, count]) => ({ party, count }));
  if (votes.length === 0) return { empty: true };
  const parties = rankDescending(votes.filter((v) => v.party !== NO_PARTY), (v) => v.count, (v) => v.party);
  const ranked = [...parties, ...votes.filter((v) => v.party === NO_PARTY)];
  const leader = ranked[0]!;
  const total = votes.reduce((sum, v) => sum + v.count, 0);
  return {
    finding: text(viewKey(ID, 'finding'), {
      party: partyLabel(leader.party, text),
      count: show(context, leader.count, 'count'),
      period: periodId,
    }),
    figures: [
      { key: 'total', label: text('dashboardFramework.figure.votesCast'), value: total, unit: 'count' },
      { key: 'highest', label: text('dashboardFramework.figure.highest', { name: partyLabel(leader.party, text) }),
        value: leader.count, unit: 'count', previous: null },
    ],
    chart: {
      type: 'bar',
      labels: ranked.map((v) => partyLabel(v.party, text)),
      series: [{ label: text('dashboardFramework.labels.votesCast'), data: ranked.map((v) => v.count) }],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.party'),
    },
    explainer: text(viewKey(ID, 'explainer'), { total: show(context, total, 'count') }),
  };
}

/** The party dashboard's "votes cast" view. */
export const partiesView: DashboardView<RowsData> = {
  id: ID,
  sources: { rows: ciaSource('voting/distribution_annual_party_votes.csv') },
  prepare: prepareRows,
  periods: (data) => yearOptions(data.rows.map((row) => cellText(row, 'year'))),
  build,
};
