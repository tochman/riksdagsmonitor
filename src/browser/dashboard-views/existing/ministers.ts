/**
 * @module DashboardViews/Existing/Ministers
 * @description The ministers dashboard's framework section (U5, US4.1): the
 * documents and government bills ministries produced in each quarter of the
 * chosen year, from the ministry output export. The finding names the
 * ministry with the most documents; the export currently covers one ministry,
 * and then the finding only states its output.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { yearOptions } from '../../dashboard-framework/periods.js';
import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { cellText, ciaSource, rankDescending, show, viewKey } from '../shared.js';
import { prepareRows, rowsOfYear, sumBy, type RowsData } from './common.js';

const ID = 'ministers';

function build(data: RowsData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { text } = context;
  const rows = rowsOfYear(data.rows, periodId);
  const ministries = rankDescending(
    [...sumBy(rows, 'ministry_name', 'documents_produced')].map(([ministry, count]) => ({ ministry, count })),
    (m) => m.count, (m) => m.ministry);
  if (ministries.length === 0) return { empty: true };
  const docs = sumBy(rows, 'quarter', 'documents_produced');
  const bills = sumBy(rows, 'quarter', 'government_bills');
  const quarters = [...docs.keys()].sort((a, b) => Number(a) - Number(b));
  const top = ministries[0]!;
  const totalDocs = [...docs.values()].reduce((a, b) => a + b, 0);
  const totalBills = [...bills.values()].reduce((a, b) => a + b, 0);
  return {
    // With one ministry in the data, "the most" would mislead.
    finding: text(viewKey(ID, ministries.length > 1 ? 'finding' : 'findingOne'),
      { ministry: top.ministry, count: show(context, top.count, 'count'), period: periodId }),
    figures: [
      { key: 'documents', label: text('dashboardFramework.figure.documents'), value: totalDocs, unit: 'count' },
      { key: 'bills', label: text('dashboardFramework.figure.bills'), value: totalBills, unit: 'count' },
    ],
    chart: {
      type: 'bar',
      labels: quarters.map((quarter) => text('dashboardFramework.labels.quarter', { quarter })),
      series: [
        { label: text('dashboardFramework.labels.documents'), data: quarters.map((q) => docs.get(q) ?? 0) },
        { label: text('dashboardFramework.labels.bills'), data: quarters.map((q) => bills.get(q) ?? 0) },
      ],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.quarterHeading'),
    },
    explainer: text(viewKey(ID, 'explainer'), { ministries: ministries.length }),
  };
}

/** The ministers dashboard's "ministry output" view. */
export const ministersView: DashboardView<RowsData> = {
  id: ID,
  sources: { rows: ciaSource('distribution_ministry_effectiveness.csv') },
  prepare: prepareRows,
  periods: (data) => yearOptions(data.rows.map((row) => cellText(row, 'year'))),
  build,
};
