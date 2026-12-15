/**
 * @module scripts/newsroom/collect/run-request
 * @description The run request and the window it covers (BR1.1 to BR1.3,
 * NFR4.7, FR1.3, FR8.1). The workflow inputs are checked before any network
 * call; the run date is taken in Europe/Stockholm.
 */

import type { RunWindow } from '../bundle/types.js';
import type { Clock } from '../shared/clock.js';
import type { RunMode } from '../shared/types.js';

/** How the run was started. */
export const RUN_TRIGGERS = ['scheduled', 'manual'] as const;
export type RunTrigger = (typeof RUN_TRIGGERS)[number];

/** What started the run, read from the workflow inputs. */
export interface RunRequest {
  trigger: RunTrigger;
  /** The hand-start date, YYYY-MM-DD; the window's basis date (BR1.2). */
  date?: string;
  /** The number of days to cover, on a run started by hand; without it the days since the previous weekday run. */
  days?: number;
  /** Only ever true on a run started by hand (BR1.3). */
  election: boolean;
}

/** A workflow input failed its check; collect fails before any fetch. */
export class InvalidRunRequest extends Error {
  override name = 'InvalidRunRequest';
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const STOCKHOLM_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Stockholm',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The calendar date in Europe/Stockholm at `epochMs`, as YYYY-MM-DD. */
export function stockholmDate(epochMs: number): string {
  return STOCKHOLM_DATE.format(new Date(epochMs));
}

function isCalendarDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

/** Adds whole days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T12:00:00.000Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function readTrigger(value: string | undefined): RunTrigger {
  if (value === 'scheduled' || value === 'manual') return value;
  throw new InvalidRunRequest('invalid trigger');
}

function readElection(value: string | undefined): boolean {
  if (value === undefined || value === '' || value === 'false') return false;
  if (value === 'true') return true;
  throw new InvalidRunRequest('invalid election flag');
}

function readDate(value: string | undefined, runDate: string): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (!isCalendarDate(value) || value > runDate) throw new InvalidRunRequest('invalid date');
  return value;
}

/** Two weeks; a longer time has more documents than one run can read. */
const MAX_DAYS = 14;

function readDays(value: string | undefined): number | undefined {
  if (value === undefined || value === '') return undefined;
  if (!/^[1-9]\d?$/.test(value) || Number(value) > MAX_DAYS) throw new InvalidRunRequest('invalid number of days');
  return Number(value);
}

/**
 * Reads `NEWSROOM_TRIGGER`, `NEWSROOM_DATE`, `NEWSROOM_DAYS` and
 * `NEWSROOM_ELECTION` and returns a checked request, or throws
 * {@link InvalidRunRequest}. The number of days and the election flag are
 * ignored on a scheduled run.
 */
export function parseRunRequest(env: Readonly<Record<string, string | undefined>>, clock: Clock): RunRequest {
  const trigger = readTrigger(env.NEWSROOM_TRIGGER);
  const election = readElection(env.NEWSROOM_ELECTION) && trigger === 'manual';
  const date = readDate(env.NEWSROOM_DATE, stockholmDate(clock.now()));
  const days = trigger === 'manual' ? readDays(env.NEWSROOM_DAYS) : undefined;
  return { trigger, ...(date === undefined ? {} : { date }), ...(days === undefined ? {} : { days }), election };
}

/** The window's basis date: the hand-start date, else the run date. */
export function basisDateOf(request: RunRequest, clock: Clock): string {
  return request.date ?? stockholmDate(clock.now());
}

/** The run log's mode for a request. */
export function runModeOf(request: RunRequest): RunMode {
  return request.election ? 'election' : request.trigger;
}

/**
 * The days since the previous weekday run (BR1.1): Monday covers Friday to
 * Sunday, Tuesday to Friday the day before, and a hand-started Saturday or
 * Sunday the previous Friday through the day before. With `days`, that many
 * days through the day before.
 */
export function computeWindow(basisDate: string, days?: number): RunWindow {
  const weekday = new Date(`${basisDate}T12:00:00.000Z`).getUTCDay();
  const end = addDays(basisDate, -1);
  if (days !== undefined) return { start: addDays(basisDate, -days), end, basisDate };
  const daysBackToFriday: Record<number, number> = { 0: 2, 1: 3, 6: 1 };
  const start = addDays(basisDate, -(daysBackToFriday[weekday] ?? 1));
  return { start, end, basisDate };
}
