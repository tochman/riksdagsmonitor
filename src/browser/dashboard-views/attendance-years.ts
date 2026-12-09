/**
 * @module DashboardViews/AttendanceYears
 * @description "How has each party's attendance changed since 2002?"
 * (US-0106 U4, US3.1, AC3.1.4): the year-by-year "More charts" view on the
 * Attendance page, in its own framework section (ADR-002). One line per
 * party, from the first year of `attendance.csv` to the newest full year
 * (2026 is left out until it is complete), each value the share of votes
 * present to one decimal; the parties in the main chart's order. A year a
 * party has no row for (SD before 2010) is a gap, never 0. The table lists
 * every value. The board's line under the question, on the 2020–21 dip
 * during the pandemic pairing agreement, is a fixed text: the data does not
 * give the reason (settled at plan approval).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../dashboard-framework/types.js';
import { partyName, prepareAttendance, sharesIn, tenth, type AttendanceData } from './attendance.js';
import { singlePeriod } from './existing/common.js';
import { viewKey } from './shared.js';
import { SUMMARY_SOURCES, presentShare } from './summaries.js';

const ID = 'attendance-years';
const key = (name: string): string => viewKey(ID, name);

/** A party's share in each of `years`, to one decimal; `null` where it has no row or no votes. */
function lineOf(data: AttendanceData, party: string, years: readonly number[]): (number | null)[] {
  return years.map((year) => {
    const row = data.years.find((y) => y.year === year && y.party === party);
    const share = row ? presentShare(row.votes, row.absent) : null;
    return share === null ? null : tenth(share);
  });
}

/** Every party in the file: the newest year's order first, then any party not in that year, by code. */
function partiesOf(data: AttendanceData, newest: number): string[] {
  const ordered = sharesIn(data, newest).map((p) => p.party);
  const others = [...new Set(data.years.map((y) => y.party))].filter((p) => !ordered.includes(p)).sort();
  return [...ordered, ...others];
}

function build(data: AttendanceData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.newestYear === null) return { empty: true };
  const { text } = context;
  const years = [...new Set(data.years.map((y) => y.year))].sort((a, b) => a - b);
  const labels = years.map(String);
  const series = partiesOf(data, data.newestYear).map((party) => ({ label: partyName(party, text), data: lineOf(data, party, years) }));
  const na = text('dashboardFramework.na.value');
  const first = years[0]!;
  return {
    finding: text(key('title')),
    figures: [],
    chart: { type: 'line', labels, series, unit: 'percent', labelHeading: text('dashboardFramework.labels.year') },
    explainer: text(key('explainer'), { first, last: data.newestYear }),
    table: {
      caption: text(key('table.caption'), { first, last: data.newestYear }),
      columns: [text('dashboardFramework.labels.year'), ...series.map((s) => s.label)],
      rows: labels.map((year, i) => [year, ...series.map((s) => s.data[i] ?? na)]),
      unit: 'percent',
    },
  };
}

/** The year-by-year view of the Attendance page. */
export const attendanceYearsView: DashboardView<AttendanceData> = {
  id: ID,
  slug: 'attendance',
  sources: { parties: SUMMARY_SOURCES.attendance },
  prepare: prepareAttendance,
  periods: (data, context) => singlePeriod(data.newestYear !== null, context.text),
  build,
};
