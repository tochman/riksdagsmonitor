/**
 * @module DashboardFramework/Periods
 * @description Periods for the dashboard period control (U5, AC4.1.2). Period
 * ids are stable and travel in `?period=`: a year (`2024`), a session
 * (`session:2024/25`), a term (`term:2022–2026`) or `all` for a view with a
 * single period. A key figure's change compares with the exact preceding
 * period, never an older one across a gap.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { TERM_STARTS, addDays, termFor } from '../shared/analytics/periods.js';
import type { PeriodOption, Translate } from './types.js';

/** The id of the single period of a view whose data has no periods. */
export const ALL_PERIODS = 'all';

const SESSION_PREFIX = 'session:';
const TERM_PREFIX = 'term:';
const SESSION_RE = /^(\d{4})\/(\d{2})$/;
const YEAR_RE = /^\d{4}$/;

/** Each year once, oldest first; values that are not whole four-digit years are left out. */
export function yearOptions(values: Iterable<string | number>): PeriodOption[] {
  const years = new Set<number>();
  for (const value of values) {
    const text = String(value).trim();
    if (YEAR_RE.test(text)) years.add(Number(text));
  }
  return [...years].sort((a, b) => a - b).map((year) => ({ id: String(year), label: String(year) }));
}

function uniqueSorted(values: Iterable<string>): string[] {
  return [...new Set([...values].filter((v) => v.trim() !== ''))].sort();
}

/** Sessions (`2024/25`) as options, oldest first. */
export function sessionOptions(sessions: Iterable<string>, text: Translate): PeriodOption[] {
  return uniqueSorted(sessions).map((session) => ({
    id: `${SESSION_PREFIX}${session}`,
    label: text('dashboardFramework.period.session', { session }),
  }));
}

/** Terms (`2022–2026`) as options, oldest first. */
export function termOptions(terms: Iterable<string>, text: Translate): PeriodOption[] {
  return uniqueSorted(terms).map((term) => ({
    id: `${TERM_PREFIX}${term}`,
    label: text('dashboardFramework.period.term', { term }),
  }));
}

/** The label of any period id. */
export function periodLabel(id: string, text: Translate): string {
  if (id.startsWith(SESSION_PREFIX)) return text('dashboardFramework.period.session', { session: id.slice(SESSION_PREFIX.length) });
  if (id.startsWith(TERM_PREFIX)) return text('dashboardFramework.period.term', { term: id.slice(TERM_PREFIX.length) });
  if (id === ALL_PERIODS) return text('dashboardFramework.period.all');
  return id;
}

/** The session of a `session:` id, or `null`. */
export function sessionOf(id: string): string | null {
  return id.startsWith(SESSION_PREFIX) ? id.slice(SESSION_PREFIX.length) : null;
}

/** The term of a `term:` id, or `null`. */
export function termOf(id: string): string | null {
  return id.startsWith(TERM_PREFIX) ? id.slice(TERM_PREFIX.length) : null;
}

/** `?period=` from a query string, or `null`. */
export function readPeriodParam(search: string): string | null {
  const value = new URLSearchParams(search).get('period');
  return value && value.trim() !== '' ? value : null;
}

/** The address with `?period=` set, keeping every other parameter and the fragment. */
export function withPeriodParam(href: string, id: string): string {
  const url = new URL(href);
  url.searchParams.set('period', id);
  return url.toString();
}

/** The requested period when offered, else the view default, else the newest; none without options. */
export function choosePeriod(
  options: readonly PeriodOption[],
  requested: string | null,
  fallback?: string,
): string | undefined {
  const offered = (id: string | null | undefined): id is string => !!id && options.some((o) => o.id === id);
  if (offered(requested)) return requested;
  if (offered(fallback)) return fallback;
  return options.at(-1)?.id;
}

function previousSession(session: string): string | null {
  const match = SESSION_RE.exec(session);
  if (!match) return null;
  const start = Number(match[1]) - 1;
  return `${SESSION_PREFIX}${start}/${String((start + 1) % 100).padStart(2, '0')}`;
}

function previousTerm(term: string): string | null {
  const index = TERM_STARTS.findIndex((start) => termFor(start)?.id === term);
  if (index <= 0) return null;
  const earlier = termFor(TERM_STARTS[index - 1]!);
  return earlier ? `${TERM_PREFIX}${earlier.id}` : null;
}

/** The year, session or term just before `id`, or `null` (single period, first term, unknown id). */
export function previousPeriodId(id: string): string | null {
  if (YEAR_RE.test(id)) return String(Number(id) - 1);
  const session = sessionOf(id);
  if (session !== null) return previousSession(session);
  const term = termOf(id);
  if (term !== null) return previousTerm(term);
  return null;
}

/**
 * The first and last day of a session (`2024/25`). It starts on 1 September,
 * or when the new Riksdag meets in an election year, and ends the day before
 * the next session starts.
 */
export function sessionRange(session: string): { start: string; end: string } | null {
  const match = SESSION_RE.exec(session);
  if (!match) return null;
  const startOf = (year: number): string =>
    TERM_STARTS.find((start) => start.startsWith(`${year}-`)) ?? `${year}-09-01`;
  const year = Number(match[1]);
  return { start: startOf(year), end: addDays(startOf(year + 1), -1) };
}
