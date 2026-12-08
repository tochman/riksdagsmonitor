/**
 * @module DashboardViews/Existing/SeasonalPatterns
 * @description The seasonal-patterns dashboard's framework section (U5,
 * US4.1): the votes held in each quarter of the chosen year, from the seasonal
 * activity patterns (rows for the same quarter are added up). The finding
 * names the busiest quarter.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { yearOptions } from '../../dashboard-framework/periods.js';
import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { cellText, ciaSource, rankDescending, show, viewKey } from '../shared.js';
import { prepareRows, rowsOfYear, sumBy, type RowsData } from './common.js';

const ID = 'seasonal-patterns';

function build(data: RowsData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { text } = context;
  const quarters = [...sumBy(rowsOfYear(data.rows, periodId), 'quarter', 'total_ballots')]
    .map(([quarter, votes]) => ({ quarter, votes }))
    .sort((a, b) => Number(a.quarter) - Number(b.quarter));
  if (quarters.length === 0) return { empty: true };
  const quarterLabel = (quarter: string): string => text('dashboardFramework.labels.quarter', { quarter });
  const busiest = rankDescending(quarters, (q) => q.votes, (q) => q.quarter)[0]!;
  const total = quarters.reduce((sum, q) => sum + q.votes, 0);
  return {
    finding: text(viewKey(ID, 'finding'), {
      quarter: quarterLabel(busiest.quarter),
      count: show(context, busiest.votes, 'count'),
      period: periodId,
    }),
    figures: [
      { key: 'votes', label: text('dashboardFramework.figure.votesHeld'), value: total, unit: 'count' },
      { key: 'busiest', label: text('dashboardFramework.figure.highest', { name: quarterLabel(busiest.quarter) }),
        value: busiest.votes, unit: 'count', previous: null },
    ],
    chart: {
      type: 'bar',
      labels: quarters.map((q) => quarterLabel(q.quarter)),
      series: [{ label: text('dashboardFramework.labels.votesHeld'), data: quarters.map((q) => q.votes) }],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.quarterHeading'),
    },
    explainer: text(viewKey(ID, 'explainer'), { total: show(context, total, 'count') }),
  };
}

/** The seasonal-patterns dashboard's "votes per quarter" view. */
export const seasonalPatternsView: DashboardView<RowsData> = {
  id: ID,
  sources: { rows: ciaSource('seasonal/view_riksdagen_seasonal_activity_patterns_sample.csv') },
  prepare: prepareRows,
  periods: (data) => yearOptions(data.rows.map((row) => cellText(row, 'year'))),
  build,
};
