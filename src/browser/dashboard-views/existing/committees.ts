/**
 * @module DashboardViews/Existing/Committees
 * @description The committee dashboard's framework section (U5, US4.1): the
 * documents each committee handled in the chosen year, from the yearly
 * committee documents. The finding names the busiest committee.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { yearOptions } from '../../dashboard-framework/periods.js';
import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { cellText, ciaSource, rankDescending, show, viewKey } from '../shared.js';
import { prepareRows, rowsOfYear, sumBy, type RowsData } from './common.js';

const ID = 'committees';

function build(data: RowsData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { text } = context;
  const docs = rankDescending(
    [...sumBy(rowsOfYear(data.rows, periodId), 'committee', 'doc_count')].map(([committee, count]) => ({ committee, count })),
    (d) => d.count, (d) => d.committee);
  if (docs.length === 0) return { empty: true };
  const busiest = docs[0]!;
  const total = docs.reduce((sum, d) => sum + d.count, 0);
  return {
    finding: text(viewKey(ID, 'finding'), {
      committee: busiest.committee,
      count: show(context, busiest.count, 'count'),
      period: periodId,
    }),
    figures: [
      { key: 'total', label: text('dashboardFramework.figure.documents'), value: total, unit: 'count' },
      { key: 'committees', label: text('dashboardFramework.figure.committees'), value: docs.length, unit: 'count' },
    ],
    chart: {
      type: 'bar',
      horizontal: true,
      labels: docs.map((d) => d.committee),
      series: [{ label: text('dashboardFramework.labels.documents'), data: docs.map((d) => d.count) }],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.committee'),
    },
    explainer: text(viewKey(ID, 'explainer'), { total: show(context, total, 'count') }),
  };
}

/** The committee dashboard's "documents per committee" view. */
export const committeesView: DashboardView<RowsData> = {
  id: ID,
  sources: { rows: ciaSource('distribution_annual_committee_documents.csv') },
  prepare: prepareRows,
  periods: (data) => yearOptions(data.rows.map((row) => cellText(row, 'year'))),
  build,
};
