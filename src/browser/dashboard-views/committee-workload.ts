/**
 * @module DashboardViews/CommitteeWorkload
 * @description "Committee workload" (Dashboards, U5, US5.4): for the chosen
 * year, the matters each committee received and the reports it delivered,
 * from U3's `committeeWorkload` over the yearly document counts and the
 * committee decisions (AC5.4.1). Free to use, like every dashboard (AC5.4.2).
 * The counts come from `cia-data/summaries/committee-workload.csv`, which the
 * prebuild computes with `committeeWorkload` (Step 17b), so the browser no
 * longer downloads the 11 MB decisions export; "What this shows" links it.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CommitteeWorkload } from '../shared/analytics/workload.js';
import { periodLabel, yearOptions } from '../dashboard-framework/periods.js';
import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../dashboard-framework/types.js';
import { SOURCES, rankDescending, show, viewKey } from './shared.js';
import { SUMMARY_SOURCES, parseWorkloadSummary } from './summaries.js';

const ID = 'committee-workload';

interface WorkloadData {
  readonly rows: readonly CommitteeWorkload[];
}

function build(data: WorkloadData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const year = Number(periodId);
  const rows = rankDescending(data.rows.filter((r) => r.year === year), (r) => r.received, (r) => r.committee);
  const received = rows.reduce((sum, r) => sum + r.received, 0);
  // Without matters received there is no busiest committee to name, only
  // reports, so the period is shown as having no data (US5.4, AC4.4).
  if (rows.length === 0 || received === 0) return { empty: true };
  const { text } = context;
  const busiest = rows[0]!;
  const reported = rows.reduce((sum, r) => sum + r.reported, 0);
  return {
    finding: text(viewKey(ID, 'finding'), {
      committee: busiest.committee,
      count: show(context, busiest.received, 'count'),
      period: periodLabel(periodId, text),
    }),
    figures: [
      { key: 'received', label: text('dashboardFramework.labels.received'), value: received, unit: 'count' },
      { key: 'reported', label: text('dashboardFramework.labels.reported'), value: reported, unit: 'count' },
    ],
    chart: {
      type: 'bar',
      horizontal: true,
      labels: rows.map((r) => r.committee),
      series: [
        { label: text('dashboardFramework.labels.received'), data: rows.map((r) => r.received) },
        { label: text('dashboardFramework.labels.reported'), data: rows.map((r) => r.reported) },
      ],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.committee'),
    },
    explainer: text(viewKey(ID, 'explainer'), {
      received: show(context, received, 'count'),
      reported: show(context, reported, 'count'),
    }),
  };
}

/** The "Committee workload" view. */
export const committeeWorkloadView: DashboardView<WorkloadData> = {
  id: ID,
  sources: { summary: SUMMARY_SOURCES.committeeWorkload },
  fullSource: SOURCES.committeeDecisions,
  prepare: (tables) => ({ rows: parseWorkloadSummary(tables.summary ?? []) }),
  periods: (data) => yearOptions(data.rows.map((r) => r.year)),
  build,
};
