/**
 * @module Scripts/BuildDashboardSummaries/Dates
 * @description The data-date rules of the dashboard data builder (US-0106
 * U1, FR1.4, ADR-003): the newest record date in a file's rows, or, for a
 * yearly export, the end of its newest complete year. A date is never the
 * build date; the build time only tells whether a year has ended.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { SummaryTable } from '../../src/browser/dashboard-views/summaries.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The calendar date of `now` as `YYYY-MM-DD` (UTC). */
export function isoDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** The newest ISO date among `dates`, ignoring empty values and any after `notAfter`; `null` when none. */
export function newestDate(dates: Iterable<string | null | undefined>, notAfter?: string): string | null {
  let newest: string | null = null;
  for (const date of dates) {
    if (!date || !ISO_DATE.test(date)) continue;
    if (notAfter !== undefined && date > notAfter) continue;
    if (newest === null || date > newest) newest = date;
  }
  return newest;
}

/** The date of the newest vote among ballot rows. */
export function newestVoteDate(rows: readonly { readonly voteDate: string }[]): string | null {
  return newestDate(rows.map((row) => row.voteDate));
}

/** The newest date in one column of a summary's rows. */
export function newestInColumn(table: SummaryTable, column: string): string | null {
  const index = table.columns.indexOf(column);
  if (index < 0) return null;
  return newestDate(table.rows.map((row) => String(row[index] ?? '')));
}

/**
 * The day the days in office of the current posts run to (rule `days-served`,
 * US-0106 U11): the newest of each current post's first day plus its days
 * served. `null` when no current post has both.
 */
export function daysServedDate(posts: Iterable<{ readonly from: string; readonly days: number | null; readonly active: boolean }>): string | null {
  const ends: string[] = [];
  for (const post of posts) {
    if (!post.active || post.days === null || !Number.isInteger(post.days) || !ISO_DATE.test(post.from)) continue;
    const start = Date.parse(`${post.from}T00:00:00Z`);
    ends.push(new Date(start + post.days * 86_400_000).toISOString().slice(0, 10));
  }
  return newestDate(ends);
}

/**
 * The last day of the newest complete year among `years`. A year that has
 * not ended at `now` is not complete, so the year before it is used.
 */
export function newestFullYear(years: Iterable<number>, now: Date): string | null {
  let newest: number | null = null;
  for (const year of years) {
    if (Number.isInteger(year) && (newest === null || year > newest)) newest = year;
  }
  if (newest === null) return null;
  const complete = Math.min(newest, now.getUTCFullYear() - 1);
  return `${complete}-12-31`;
}
