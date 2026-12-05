/**
 * @module DashboardViews/Existing/Hub
 * @description The dashboard hub's framework section (U5, US4.1): the seats
 * each party holds in the Riksdag now, from the party summary's members
 * serving in parliament. The finding names the largest party.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { ciaSource, rankDescending, show, viewKey } from '../shared.js';
import { NO_PARTY, partyLabel, prepareRows, singlePeriod, sumBy, type RowsData } from './common.js';

const ID = 'hub';

function build(data: RowsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { text } = context;
  const seats = [...sumBy(data.rows, 'party', 'total_active_parliament')]
    .filter(([party, count]) => count > 0 && party !== '')
    .map(([party, count]) => ({ party, count }));
  if (seats.length === 0) return { empty: true };
  const parties = rankDescending(seats.filter((s) => s.party !== NO_PARTY), (s) => s.count, (s) => s.party);
  const ranked = [...parties, ...seats.filter((s) => s.party === NO_PARTY)];
  const total = seats.reduce((sum, s) => sum + s.count, 0);
  const largest = parties[0] ?? ranked[0]!;
  return {
    finding: text(viewKey(ID, 'finding'), {
      party: partyLabel(largest.party, text),
      seats: show(context, largest.count, 'count'),
      total: show(context, total, 'count'),
    }),
    figures: [
      { key: 'seats', label: text('dashboardFramework.figure.seats'), value: total, unit: 'count' },
      { key: 'largest', label: text('dashboardFramework.figure.highest', { name: partyLabel(largest.party, text) }),
        value: largest.count, unit: 'count' },
      { key: 'parties', label: text('dashboardFramework.figure.parties'), value: parties.length, unit: 'count' },
    ],
    chart: {
      type: 'bar',
      horizontal: true,
      labels: ranked.map((s) => partyLabel(s.party, text)),
      series: [{ label: text('dashboardFramework.labels.seats'), data: ranked.map((s) => s.count) }],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.party'),
    },
    explainer: text(viewKey(ID, 'explainer'), { total: show(context, total, 'count') }),
  };
}

/** The hub's "seats in the Riksdag" view. */
export const hubView: DashboardView<RowsData> = {
  id: ID,
  sources: { rows: ciaSource('view_riksdagen_party_summary_sample.csv') },
  prepare: prepareRows,
  periods: (data, { text }) => singlePeriod(data.rows.length > 0, text),
  build,
};
