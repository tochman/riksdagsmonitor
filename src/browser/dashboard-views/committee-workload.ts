/**
 * @module DashboardViews/CommitteeWorkload
 * @description The free Committee workload dashboard's main view (US-0106
 * U7, US6.1, AC6.1.1, AC6.1.2), as its refined board draws it: one bar per
 * standing committee for the newest full year in the data (2025), the
 * reports it delivered, most first and equal counts in committee-code order,
 * with the value beside each bar. Each bar is labelled with the committee's
 * name and code through the Committees view's `committeeLabel`, so the
 * export's upper-case codes (FIU, JUU, FÖU) read FiU, JuU and FöU. The joint
 * Foreign Affairs and Defence committee (UFöU) and the temporary committees
 * are left out: the chart shows the standing committees (settled at plan
 * approval, open point 4).
 *
 * The finding is computed and names the committee with the most reports by
 * its formal name, "The Committee on the Constitution delivered the most
 * reports in 2025: 37" (open point 3). A report counts in the year it was
 * published, whatever the export records about its decision (open point 1).
 * The year is the newest one before the current year, as on Attendance, so
 * the partial current year is passed over and there is no period to pick. A
 * free board: no key figures, summary, comparison or drill-down (FR3.1). The
 * "More charts" view, documents received against reports delivered by year,
 * is `committee-workload-years.ts`.
 *
 * It reads the prepared `committee-workload.csv`, which the prebuild computes
 * with `committeeWorkload` and dates by the newest report of its newest full
 * year (rule `newest-record`). Earlier (U5) this view showed matters received
 * and reports delivered for a chosen year, with two key figures.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type {
  DashboardView,
  EmptyResult,
  LoadedTables,
  PeriodOption,
  Translate,
  ViewContext,
  ViewResult,
} from '../dashboard-framework/types.js';
import type { CommitteeWorkload } from '../shared/analytics/workload.js';
import { committeeLabel } from './existing/committees.js';
import { SOURCES, rankDescending, show, viewKey } from './shared.js';
import { SUMMARY_SOURCES, parseWorkloadSummary } from './summaries.js';
import { committeeOf } from './summaries/committees.js';

const ID = 'committee-workload';
const key = (name: string): string => viewKey(ID, name);

/** The joint Foreign Affairs and Defence committee, left off the charts. */
const JOINT_COMMITTEE = 'UFöU';

/** What the Committee workload views read: the standing committees' rows, and the full years in the data. */
export interface CommitteeWorkloadData {
  readonly rows: readonly CommitteeWorkload[];
  /** The years before the current one, oldest first. */
  readonly fullYears: readonly number[];
}

/** True for a standing committee: a known committee that is not the joint UFöU. */
export function isStandingCommittee(code: string): boolean {
  const info = committeeOf(code);
  return info !== null && info.code !== JOINT_COMMITTEE;
}

/** A committee's code as the Riksdag writes it ("FiU" for the export's "FIU"). */
export function committeeCode(code: string): string {
  return committeeOf(code)?.code ?? code;
}

/** A committee's name with its code, from the export's code: "Finance (FiU)". */
export function workloadLabel(code: string, text: Translate): string {
  return committeeLabel(committeeCode(code), text);
}

/** The prepared file as the views read it: standing committees only, and the years that have ended. */
export function prepareWorkload(tables: LoadedTables): CommitteeWorkloadData {
  const rows = parseWorkloadSummary(tables.summary ?? []).filter((row) => isStandingCommittee(row.committee));
  const current = new Date().getUTCFullYear();
  const fullYears = [...new Set(rows.map((row) => row.year))].filter((year) => year < current).sort((a, b) => a - b);
  return { rows, fullYears };
}

/** The rows of `year`. */
export function rowsOfYear(data: CommitteeWorkloadData, year: number): CommitteeWorkload[] {
  return data.rows.filter((row) => row.year === year);
}

function periods(data: CommitteeWorkloadData): PeriodOption[] {
  const newest = data.fullYears.at(-1);
  return newest === undefined ? [] : [{ id: String(newest), label: String(newest) }];
}

function build(data: CommitteeWorkloadData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const year = Number(periodId);
  if (year !== data.fullYears.at(-1)) return { empty: true };
  const ranked = rankDescending(rowsOfYear(data, year), (r) => r.reported, (r) => r.committee);
  if (ranked.length === 0 || ranked[0]!.reported === 0) return { empty: true };
  const { text } = context;
  const top = ranked[0]!;
  const labels = ranked.map((r) => workloadLabel(r.committee, text));
  const reported = text('dashboardFramework.labels.reported');
  const committee = text('dashboardFramework.labels.committee');
  return {
    finding: text(key('finding'), {
      committee: text(key(`formalNames.${committeeOf(top.committee)!.key}`)),
      year,
      count: show(context, top.reported, 'count'),
    }),
    figures: [],
    chart: {
      type: 'bar',
      labels,
      series: [{ label: text(key('series'), { year }), data: ranked.map((r) => r.reported) }],
      unit: 'count',
      horizontal: true,
      valuesBesideBars: true,
      labelHeading: committee,
    },
    explainer: [text(key('note'), { year }), text(key('dataNote'), { year, next: year + 1 })].join(' '),
    table: {
      caption: text(key('table.caption'), { year }),
      columns: [committee, reported],
      rows: ranked.map((r, i) => [labels[i]!, r.reported]),
      columnUnits: [null, 'count'],
    },
  };
}

/** The free Committee workload dashboard's main view. */
export const committeeWorkloadView: DashboardView<CommitteeWorkloadData> = {
  id: ID,
  sources: { summary: SUMMARY_SOURCES.committeeWorkload },
  fullSource: SOURCES.committeeDecisions,
  prepare: prepareWorkload,
  periods,
  build,
};
