/**
 * @module DashboardViews/CommitteeWorkloadYears
 * @description "How much does each committee receive, and deliver?"
 * (US-0106 U7, US6.1): the "More charts" view on the Committee workload
 * page, in its own framework section (ADR-002). A year picker inside this
 * section offers the full years in the data, newest first (from 2000); the
 * main chart above has none (FR3.1 forbids it there only; settled at plan
 * approval, open point 5). For the chosen year: one bar per standing
 * committee with the documents it received, most first and equal counts in
 * committee-code order, the value beside each bar and "N reports delivered"
 * beside the value (the chart's `details`). Received runs to several hundred
 * and delivered only to a few dozen, so the two are not drawn on one axis.
 * The joint UFöU is left out, as on the main chart. The table gives both
 * counts per committee.
 *
 * It reads the same prepared `committee-workload.csv` as the main view. The
 * board's line under the question is a fixed text in the page
 * (`committeeWorkloadYears.lead`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, PeriodOption, ViewContext, ViewResult } from '../dashboard-framework/types.js';
import { prepareWorkload, rowsOfYear, workloadLabel, type CommitteeWorkloadData } from './committee-workload.js';
import { newestFirst } from './existing/committees.js';
import { rankDescending, show, viewKey } from './shared.js';
import { SUMMARY_SOURCES } from './summaries.js';

const ID = 'committee-workload-years';
const key = (name: string): string => viewKey(ID, name);

function periods(data: CommitteeWorkloadData): PeriodOption[] {
  return newestFirst(data.fullYears);
}

function build(data: CommitteeWorkloadData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const year = Number(periodId);
  if (!data.fullYears.includes(year)) return { empty: true };
  const ranked = rankDescending(rowsOfYear(data, year), (r) => r.received, (r) => r.committee);
  if (ranked.length === 0 || ranked[0]!.received === 0) return { empty: true };
  const { text } = context;
  const labels = ranked.map((r) => workloadLabel(r.committee, text));
  const committee = text('dashboardFramework.labels.committee');
  return {
    finding: text(key('title')),
    figures: [],
    chart: {
      type: 'bar',
      labels,
      series: [{ label: text(key('series'), { year }), data: ranked.map((r) => r.received) }],
      details: ranked.map((r) => text(key(r.reported === 1 ? 'detail.one' : 'detail.other'), { count: show(context, r.reported, 'count') })),
      unit: 'count',
      horizontal: true,
      valuesBesideBars: true,
      labelHeading: committee,
    },
    explainer: text(key('explainer'), { year }),
    table: {
      caption: text(key('table.caption'), { year }),
      columns: [committee, text(key('table.received')), text('dashboardFramework.labels.reported')],
      rows: ranked.map((r, i) => [labels[i]!, r.received, r.reported]),
      columnUnits: [null, 'count', 'count'],
    },
  };
}

/** The year-by-year view of the Committee workload page. */
export const committeeWorkloadYearsView: DashboardView<CommitteeWorkloadData> = {
  id: ID,
  slug: 'committee-workload',
  sources: { summary: SUMMARY_SOURCES.committeeWorkload },
  prepare: prepareWorkload,
  periods,
  defaultPeriod: (options) => options[0]?.id,
  periodLabel: 'dashboardFramework.labels.year',
  build,
};
