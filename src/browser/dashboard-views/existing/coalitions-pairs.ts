/**
 * @module DashboardViews/Existing/CoalitionsPairs
 * @description "Which parties vote alike, in every pair?" (US-0106 U9,
 * US8.1, AC8.1.3): a "More charts" view on the Coalitions page, in its own
 * framework section (ADR-002). Every real pair of parties as one bar, the
 * share of their shared votes where both voted the same way, all years
 * together, highest first and equal shares in pair-code order, from
 * `coalitions-pairs.csv`. The board draws a grid; the framework has no grid
 * chart, so every pair is a bar with a values table (open point 2). Shares
 * keep one decimal.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { viewKey } from '../shared.js';
import { COALITIONS_SOURCES } from '../summaries/coalitions.js';
import { pairLabel, realPairs, type Pair } from './coalitions.js';
import { oneDecimal, singlePeriod } from './common.js';

const ID = 'coalitions-pairs';
const key = (name: string): string => viewKey(ID, name);

/** Every real pair, highest share first. */
export interface PairsData {
  readonly pairs: readonly Pair[];
}

function build(data: PairsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.pairs.length === 0) return { empty: true };
  const { text } = context;
  const labels = data.pairs.map((p) => pairLabel(p, text));
  return {
    finding: text(key('title')),
    figures: [],
    chart: {
      type: 'bar',
      horizontal: true,
      valuesBesideBars: true,
      labels,
      series: [{ label: text('dashboardFramework.labels.votedAlike'), data: data.pairs.map((p) => oneDecimal(p.share)) }],
      unit: 'percent',
      labelHeading: text('dashboardFramework.labels.pair'),
    },
    explainer: text(key('explainer'), { total: data.pairs.length }),
    table: {
      caption: text(key('table.caption'), { total: data.pairs.length }),
      columns: [
        text('dashboardFramework.labels.pair'), text('dashboardFramework.labels.votedAlike'),
        text('dashboardViews.coalitions.table.agreed'), text('dashboardFramework.labels.sharedVotes'),
      ],
      rows: data.pairs.map((p, i) => [labels[i]!, oneDecimal(p.share), p.agreed, p.shared]),
      columnUnits: [null, 'percent', 'count', 'count'],
    },
  };
}

/** The "every pair" view of the Coalitions page. */
export const coalitionsPairsView: DashboardView<PairsData> = {
  id: ID,
  slug: 'coalitions',
  sources: { pairs: COALITIONS_SOURCES.pairs },
  prepare: (tables: LoadedTables) => ({ pairs: realPairs(tables) }),
  periods: (data, context) => singlePeriod(data.pairs.length > 0, context.text),
  build,
};
