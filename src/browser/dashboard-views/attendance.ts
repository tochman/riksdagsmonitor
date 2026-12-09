/**
 * @module DashboardViews/Attendance
 * @description The free Attendance dashboard's main view (US-0106 U4, US3.1,
 * AC3.1.1, AC3.1.2, AC3.1.4), as its refined board draws it: one bar per
 * party for the newest full year in the data (2025), highest first, with the
 * whole percent beside each bar (the chart's `valuesBesideBars`), and a
 * finding computed from the year: "Every party was present for at least 81 %
 * of the chamber's votes in 2025", the lowest party's share rounded to a
 * whole percent. The table under the chart keeps one decimal.
 *
 * It reads the prepared `attendance.csv` (the yearly party votes export,
 * full years only, dated by the end of the newest full year). The present
 * share is worked out here from the votes and the votes missed, (votes −
 * absent) / votes, so it is never rounded twice; a party with no votes shows
 * "n/a" (FR2.4). The board shows only the newest full year, so there is no
 * period to pick. A free board: no key figures, summary, comparison or
 * drill-down (FR3.1). The member lookup and the year-by-year chart are their
 * own "More charts" views (`attendance-member.ts`, `attendance-years.ts`).
 * Earlier (U5) this view showed attendance per session from the ballot
 * export, with three key figures and the lookup under its table.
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
import { NO_PARTY, partyLabel } from './existing/common.js';
import { ciaSource, show, viewKey } from './shared.js';
import {
  ATTENDANCE_EXPORTS,
  SUMMARY_SOURCES,
  parseAttendanceSummary,
  presentShare,
  type PartyVoteYear,
} from './summaries.js';

const ID = 'attendance';
const key = (name: string): string => viewKey(ID, name);

/** The full export behind `attendance.csv`: the download under "What this shows". */
export const FULL_PARTIES_SOURCE = ciaSource(ATTENDANCE_EXPORTS.parties);

/** What the Attendance views read: every party's votes and votes missed per full year. */
export interface AttendanceData {
  readonly years: readonly PartyVoteYear[];
  /** The newest full year in the file; `null` without data. */
  readonly newestYear: number | null;
}

/** One party's share of votes present in a year, 0–100; `null` without votes. */
export interface PartyShare {
  readonly party: string;
  readonly share: number | null;
}

/** A value to one decimal. */
export const tenth = (value: number): number => Math.round(value * 10) / 10;

/** A party as the charts label it: "Social Democrats (S)"; the code alone when its name is unknown. */
export function partyName(code: string, text: Translate): string {
  if (code === NO_PARTY) return partyLabel(code, text);
  const nameKey = `home.parties.${code}`;
  const name = text(nameKey);
  return name === nameKey || name === '' ? code : `${name} (${code})`;
}

/** The parties' shares in `year`, highest first; a party with no share comes last; equal shares by code. */
export function sharesIn(data: AttendanceData, year: number): PartyShare[] {
  return data.years
    .filter((y) => y.year === year && y.party !== NO_PARTY)
    .map((y) => ({ party: y.party, share: presentShare(y.votes, y.absent) }))
    .sort((a, b) => (b.share ?? -1) - (a.share ?? -1) || a.party.localeCompare(b.party, 'sv'));
}

/** The prepared party file as the views read it. */
export function prepareAttendance(tables: LoadedTables): AttendanceData {
  const years = parseAttendanceSummary(tables.parties ?? []);
  return { years, newestYear: years.length === 0 ? null : Math.max(...years.map((y) => y.year)) };
}

function periods(data: AttendanceData): PeriodOption[] {
  return data.newestYear === null ? [] : [{ id: String(data.newestYear), label: String(data.newestYear) }];
}

function explainerOf(year: number, text: Translate): string {
  return [text(key('note'), { year }), text(key('fullYear'), { year, next: year + 1 })].join(' ');
}

function build(data: AttendanceData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const year = Number(periodId);
  if (data.newestYear === null || year !== data.newestYear) return { empty: true };
  const parties = sharesIn(data, year);
  const known = parties.map((p) => p.share).filter((s): s is number => s !== null);
  if (known.length === 0) return { empty: true };
  const { text } = context;
  const labels = parties.map((p) => partyName(p.party, text));
  const na = text('dashboardFramework.na.value');
  return {
    finding: text(key('finding'), { share: show(context, Math.round(Math.min(...known)), 'percent'), year }),
    figures: [],
    chart: {
      type: 'bar',
      labels,
      series: [{ label: text(key('series'), { year }), data: parties.map((p) => (p.share === null ? null : Math.round(p.share))) }],
      unit: 'percent',
      horizontal: true,
      valuesBesideBars: true,
      labelHeading: text('dashboardFramework.labels.party'),
    },
    explainer: explainerOf(year, text),
    table: {
      caption: text(key('table.caption'), { year }),
      columns: [text('dashboardFramework.labels.party'), text(key('table.present'))],
      rows: parties.map((p, i) => [labels[i]!, p.share === null ? na : tenth(p.share)]),
      columnUnits: [null, 'percent'],
    },
  };
}

/** The free Attendance dashboard's main view. */
export const attendanceView: DashboardView<AttendanceData> = {
  id: ID,
  sources: { parties: SUMMARY_SOURCES.attendance },
  fullSource: FULL_PARTIES_SOURCE,
  prepare: prepareAttendance,
  periods,
  build,
};
