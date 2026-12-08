/**
 * @module DashboardViews/Existing/CommitteesQuarters
 * @description "When are committees busiest?" (US-0106 U10, US9.1, AC9.1.3):
 * a "More charts" view on the Committees page, in its own framework section
 * (ADR-002). For the picked year, the reports each committee had in each
 * quarter, by the quarter of the date each report was created, from
 * `committees-quarters.csv`. The committees with the most reports come first.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { rankDescending, show, viewKey } from '../shared.js';
import { COMMITTEES_SOURCES, parseQuartersSummary, type CommitteeQuarter } from '../summaries/committees.js';
import { committeeLabel, newestFirst } from './committees.js';

const ID = 'committees-quarters';
const QUARTERS = [1, 2, 3, 4] as const;

/** Reports per committee, year and quarter. */
export interface QuartersData {
  readonly quarters: readonly CommitteeQuarter[];
}

function build(data: QuartersData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const year = Number(periodId);
  const rows = data.quarters.filter((q) => q.year === year);
  if (rows.length === 0) return { empty: true };
  const { text } = context;
  const counts = new Map(rows.map((q) => [`${q.committee}|${q.quarter}`, q.reports]));
  const totals = new Map<string, number>();
  for (const q of rows) totals.set(q.committee, (totals.get(q.committee) ?? 0) + q.reports);
  const committees = rankDescending([...totals], ([, total]) => total, ([code]) => code).map(([code]) => code);
  const total = rows.reduce((sum, q) => sum + q.reports, 0);
  return {
    finding: text(viewKey(ID, 'title')),
    figures: [],
    chart: {
      type: 'bar',
      horizontal: true,
      labels: committees.map((code) => committeeLabel(code, text)),
      series: QUARTERS.map((quarter) => ({
        label: text('dashboardFramework.labels.quarter', { quarter }),
        data: committees.map((code) => counts.get(`${code}|${quarter}`) ?? 0),
      })),
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.committee'),
    },
    explainer: text(viewKey(ID, 'explainer'), { year, total: show(context, total, 'count') }),
  };
}

/** The "by quarter" view of the Committees page. */
export const committeesQuartersView: DashboardView<QuartersData> = {
  id: ID,
  slug: 'committees',
  sources: { quarters: COMMITTEES_SOURCES.quarters },
  prepare: (tables: LoadedTables) => ({ quarters: parseQuartersSummary(tables.quarters ?? []) }),
  periods: (data) => newestFirst(data.quarters.map((q) => q.year)),
  defaultPeriod: (options) => options[0]?.id,
  build,
};
