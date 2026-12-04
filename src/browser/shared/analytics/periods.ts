/**
 * @module Shared/Analytics/Periods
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

export function sessionFor(isoDate: string): string {
  const year = Number(isoDate.slice(0, 4));
  const electionStart = TERM_STARTS.find(start => start.startsWith(`${year}-`));
  const boundary = electionStart ?? `${year}-09-01`;
  const startYear = isoDate >= boundary ? year : year - 1;
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`;
}

export function isoWeek(isoDate: string): IsoWeek {
  const date = new Date(toTime(isoDate));
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const year = date.getUTCFullYear();
  const week = Math.ceil(((date.getTime() - Date.UTC(year, 0, 1)) / MS_PER_DAY + 1) / 7);
  return { year, week, label: `${year}-W${String(week).padStart(2, '0')}` };
}
