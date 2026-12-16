/**
 * @module scripts/newsroom/review/weekly/week
 * @description The seven dates of an ISO week (US-0209: FR8.1). Week 1 is the
 * one with the year's first Thursday, so a week around New Year belongs to
 * the year of its Thursday.
 */

const WEEK = /^(20\d{2})-W(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The week is not written as YYYY-Www, or the year has no such week. */
export class WeekError extends Error {
  override name = 'WeekError';

  constructor() {
    super('The week must be written as YYYY-Www, such as 2026-W51, and the year must have that week.');
  }
}

const dateOf = (time: number): string => new Date(time).toISOString().slice(0, 10);

/** The dates of a week from Monday to Sunday; fails on anything but a real ISO week. */
export function weekDates(week: string): string[] {
  const match = WEEK.exec(week);
  if (match === null) throw new WeekError();
  const [, year, number] = match;
  // 4 January is always in week 1; `getUTCDay` counts from Sunday.
  const fourth = Date.UTC(Number(year), 0, 4);
  const monday = fourth - ((new Date(fourth).getUTCDay() + 6) % 7) * DAY_MS + (Number(number) - 1) * 7 * DAY_MS;
  if (!dateOf(monday + 3 * DAY_MS).startsWith(year)) throw new WeekError();
  return Array.from({ length: 7 }, (_value, day) => dateOf(monday + day * DAY_MS));
}
