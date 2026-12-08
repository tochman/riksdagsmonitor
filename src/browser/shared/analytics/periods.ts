/**
 * @module Shared/Analytics/Periods
 * @description Dates and periods for the analytics: ISO dates, terms (from the dates the new Riksdag
 * met), sessions, ISO weeks, and the shared helpers that group figures by period and party.
 */

/** A parliamentary term (mandatperiod), from the day the new Riksdag meets. */
export interface Term {
  /** Display id, for example `2018–2022`. */
  id: string;
  /** First day of the term (ISO date). */
  start: string;
  /** Last day of the term, or `null` for the current term. */
  end: string | null;
}

/** First day of each term: the day the newly elected Riksdag meets. */
export const TERM_STARTS: readonly string[] = [
  '1998-10-05',
  '2002-09-30',
  '2006-10-02',
  '2010-10-04',
  '2014-09-29',
  '2018-09-24',
  '2022-09-26',
  '2026-09-28',
];

/** An ISO-8601 week. */
export interface IsoWeek {
  year: number;
  week: number;
  /** For example `2025-W01`. */
  label: string;
}

/** In a year without an election, the Riksdag session (riksmöte) changes on this month and day. */
const SESSION_START_MONTH_DAY = '09-01';

const MS_PER_DAY = 86_400_000;
const ISO_DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;

export function toIsoDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE_PREFIX.exec(value.trim());
  if (!match) return null;
  const [, y, m, d] = match;
  const time = Date.UTC(Number(y), Number(m) - 1, Number(d));
  const check = new Date(time);
  if (check.getUTCMonth() !== Number(m) - 1 || check.getUTCDate() !== Number(d)) return null;
  return `${y}-${m}-${d}`;
}

function toTime(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromTime(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  return fromTime(toTime(isoDate) + days * MS_PER_DAY);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toTime(to) - toTime(from)) / MS_PER_DAY);
}

export function termFor(isoDate: string): Term | null {
  const index = TERM_STARTS.findLastIndex(start => start <= isoDate);
  if (index < 0) return null;
  const start = TERM_STARTS[index];
  const next = TERM_STARTS[index + 1];
  const startYear = Number(start.slice(0, 4));
  return {
    id: `${startYear}–${startYear + 4}`,
    start,
    end: next ? addDays(next, -1) : null,
  };
}

/**
 * The session (`rm`, for example `2024/25`) a date falls in. In an election year the session changes
 * when the new Riksdag meets; in other years on 1 September.
 */
export function sessionFor(isoDate: string): string {
  const year = Number(isoDate.slice(0, 4));
  const electionStart = TERM_STARTS.find(start => start.startsWith(`${year}-`));
  const boundary = electionStart ?? `${year}-${SESSION_START_MONTH_DAY}`;
  const startYear = isoDate >= boundary ? year : year - 1;
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`;
}

/** How figures are grouped over time. */
export type PeriodKind = 'session' | 'term';

/**
 * The period id a vote falls in: its session (`2024/25`, taken from the row's own `rm` when it has one)
 * or its term (`2022–2026`, empty before the first known term).
 */
export function periodOfVote(vote: { voteDate: string; rm: string }, by: PeriodKind): string {
  if (by === 'term') return termFor(vote.voteDate)?.id ?? '';
  return vote.rm || sessionFor(vote.voteDate);
}

/** Sort order for per-party figures: period, then party, both ascending. */
export function byPeriodThenParty(a: { period: string; party: string }, b: { period: string; party: string }): number {
  if (a.period !== b.period) return a.period < b.period ? -1 : 1;
  if (a.party !== b.party) return a.party < b.party ? -1 : 1;
  return 0;
}

/** A Map key built from several parts, which cannot collide however the parts are spelled. */
export function groupKey(...parts: readonly (string | number)[]): string {
  return parts.join('\u0000');
}

export function isoWeek(isoDate: string): IsoWeek {
  const date = new Date(toTime(isoDate));
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const year = date.getUTCFullYear();
  const week = Math.ceil(((date.getTime() - Date.UTC(year, 0, 1)) / MS_PER_DAY + 1) / 7);
  return { year, week, label: `${year}-W${String(week).padStart(2, '0')}` };
}
