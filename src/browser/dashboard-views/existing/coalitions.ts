/**
 * @module DashboardViews/Existing/Coalitions
 * @description The coalition dashboard's framework section (U5, US4.1): how
 * often each pair of parties voted the same way, from the coalition
 * alignment. Members outside a party are left out. The finding names the pair
 * that agrees most often.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { cellNumber, cellText, ciaSource, rankDescending, show, toPercent, viewKey } from '../shared.js';
import { NO_PARTY, prepareRows, singlePeriod, type RowsData } from './common.js';

const ID = 'coalitions';
/** The chart shows this many pairs; the table lists every pair. */
const CHART_PAIRS = 12;

interface Pair {
  readonly name: string;
  readonly share: number;
  readonly shared: number;
}

function pairsOf(data: RowsData): Pair[] {
  const pairs: Pair[] = [];
  for (const row of data.rows) {
    const one = cellText(row, 'party1');
    const two = cellText(row, 'party2');
    const rate = cellNumber(row, 'alignment_rate');
    if (!one || !two || one === NO_PARTY || two === NO_PARTY || rate === null) continue;
    pairs.push({ name: `${one}–${two}`, share: toPercent(rate), shared: cellNumber(row, 'shared_votes') ?? 0 });
  }
  return rankDescending(pairs, (p) => p.share, (p) => p.name);
}

function build(data: RowsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { text } = context;
  const pairs = pairsOf(data);
  if (pairs.length === 0) return { empty: true };
  const top = pairs[0]!;
  const bottom = pairs.at(-1)!;
  const shown = pairs.slice(0, CHART_PAIRS);
  return {
    finding: text(viewKey(ID, 'finding'), { pair: top.name, share: show(context, top.share, 'percent') }),
    figures: [
      { key: 'highest', label: text('dashboardFramework.figure.highest', { name: top.name }), value: top.share, unit: 'percent' },
      { key: 'lowest', label: text('dashboardFramework.figure.lowest', { name: bottom.name }), value: bottom.share, unit: 'percent' },
      { key: 'pairs', label: text('dashboardFramework.figure.pairs'), value: pairs.length, unit: 'count' },
    ],
    chart: {
      type: 'bar',
      horizontal: true,
      labels: shown.map((p) => p.name),
      series: [{ label: text('dashboardFramework.labels.votedAlike'), data: shown.map((p) => p.share) }],
      unit: 'percent',
      labelHeading: text('dashboardFramework.labels.pair'),
    },
    table: {
      caption: text(viewKey(ID, 'title')),
      columns: [
        text('dashboardFramework.labels.pair'),
        text('dashboardFramework.labels.votedAlike'),
        text('dashboardFramework.labels.sharedVotes'),
      ],
      rows: pairs.map((p) => [p.name, p.share, p.shared]),
      columnUnits: [null, 'percent', 'count'],
    },
    explainer: text(viewKey(ID, 'explainer'), { pairs: pairs.length }),
  };
}

/** The coalition dashboard's "voted alike" view. */
export const coalitionsView: DashboardView<RowsData> = {
  id: ID,
  sources: { rows: ciaSource('party/distribution_coalition_alignment.csv') },
  prepare: prepareRows,
  periods: (data, { text }) => singlePeriod(pairsOf(data).length > 0, text),
  build,
};
