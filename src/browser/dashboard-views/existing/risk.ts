/**
 * @module DashboardViews/Existing/Risk
 * @description The risk dashboard's framework section (U5, US4.1): the
 * average risk score of each party's members, weighted by how many members
 * are at each risk level, from the risk by party export. Members outside a
 * party are left out. The finding names the party with the highest average.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { cellNumber, cellText, ciaSource, rankDescending, show, viewKey } from '../shared.js';
import { NO_PARTY, oneDecimal, prepareRows, singlePeriod, type RowsData } from './common.js';

const ID = 'risk';

interface PartyRisk {
  readonly party: string;
  readonly score: number;
  readonly members: number;
}

function parties(data: RowsData): PartyRisk[] {
  const totals = new Map<string, { weighted: number; members: number }>();
  for (const row of data.rows) {
    const party = cellText(row, 'party');
    const members = cellNumber(row, 'politician_count');
    const score = cellNumber(row, 'avg_risk_score');
    if (!party || party === NO_PARTY || members === null || members <= 0 || score === null) continue;
    const total = totals.get(party) ?? { weighted: 0, members: 0 };
    totals.set(party, { weighted: total.weighted + score * members, members: total.members + members });
  }
  return rankDescending(
    [...totals].map(([party, t]) => ({ party, score: oneDecimal(t.weighted / t.members), members: t.members })),
    (p) => p.score, (p) => p.party);
}

function build(data: RowsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { text } = context;
  const ranked = parties(data);
  if (ranked.length === 0) return { empty: true };
  const top = ranked[0]!;
  const bottom = ranked.at(-1)!;
  const members = ranked.reduce((sum, p) => sum + p.members, 0);
  return {
    finding: text(viewKey(ID, 'finding'), { party: top.party, score: show(context, top.score, 'score') }),
    figures: [
      { key: 'highest', label: text('dashboardFramework.figure.highest', { name: top.party }), value: top.score, unit: 'score' },
      { key: 'lowest', label: text('dashboardFramework.figure.lowest', { name: bottom.party }), value: bottom.score, unit: 'score' },
      { key: 'members', label: text('dashboardFramework.figure.members'), value: members, unit: 'count' },
    ],
    chart: {
      type: 'bar',
      horizontal: true,
      labels: ranked.map((p) => p.party),
      series: [{ label: text('dashboardFramework.labels.riskScore'), data: ranked.map((p) => p.score) }],
      unit: 'score',
      labelHeading: text('dashboardFramework.labels.party'),
    },
    explainer: text(viewKey(ID, 'explainer'), { members: show(context, members, 'count') }),
  };
}

/** The risk dashboard's "average risk score per party" view. */
export const riskView: DashboardView<RowsData> = {
  id: ID,
  sources: { rows: ciaSource('distribution_risk_by_party.csv') },
  prepare: prepareRows,
  periods: (data, { text }) => singlePeriod(parties(data).length > 0, text),
  build,
};
