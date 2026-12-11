/**
 * @module Profiles/MinisterFigures
 * @description The figures of a minister's profile (US-0106 U11, US10.2,
 * AC10.2.2, AC10.2.3), built in the browser from the Ministers dashboard's
 * prepared files, so one set of files serves every profile in all 14
 * languages (open point 10): the minister's current post from
 * `ministers-people.csv` (read as text, so the person id keeps its leading
 * zeros), the newest year's bills per ministry from `ministers-bills.csv`,
 * and their dates from `data-dates.json`.
 *
 * It gives ProfileView the same shape a person figure file has: "In short"
 * (the post, the party, the date it started and the bills as a minister,
 * then the ministry's bills and rank that year), four key figures (bills as
 * a minister, documents in the last year, days in the current post, the
 * ministry's bills that year), and the comparison bars: the five ministries
 * with the most bills, plus the minister's own when it is not among them,
 * with the own one marked. Every sentence and label comes from a text key. A
 * value the data does not have is `null` with its reason, shown as "n/a",
 * never 0. The bill count is every bill the minister has put to the Riksdag
 * in any post (open point 4).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import Papa from 'papaparse';

import type { BillingFetch } from '../billing/api.js';
import { dataDateFor, formatDataDate, parseDataDates, type DataDates } from '../dashboard-framework/data-dates.js';
import type { Figure, Translate, ViewContext } from '../dashboard-framework/types.js';
import { currentMinisters, ministerTitle, ministriesOf, ministryLong, ministryShort } from '../dashboard-views/existing/ministers.js';
import { partyFullName, show } from '../dashboard-views/shared.js';
import { MINISTERS_SOURCES, parseMinistersBills, parseMinistersPeople, type MinisterPost, type MinistryYear } from '../dashboard-views/summaries/ministers.js';
import type { CSVRow } from '../shared/types.js';
import type { PersonFile } from './profile-view.js';

/** The data-dates file the minister figures take their dates from. */
export const DATA_DATES_FILE = '/cia-data/summaries/data-dates.json';

/** The comparison bars show this many ministries, plus the minister's own when it is not among them. */
export const BAR_MINISTRIES = 5;

/** The highest rank with its own ordinal text key (`profiles.minister.ordinals.<n>`). */
const LAST_ORDINAL = 11;

const REQUEST: RequestInit = { credentials: 'same-origin' };

/** Rows of a prepared CSV, every cell as text. */
function csvRows(body: string): CSVRow[] {
  const parsed = Papa.parse<CSVRow>(body.trim(), { header: true, dynamicTyping: false, skipEmptyLines: true });
  if (parsed.errors.length > 0) throw new Error(`CSV parse error: ${parsed.errors[0]!.message}`);
  return parsed.data;
}

/** Read a prepared CSV; fails on an HTTP error or a parse error. Shared with the member figures (U12). */
export async function readCsv(fetchFn: BillingFetch, path: string): Promise<CSVRow[]> {
  const response = await fetchFn(path, { ...REQUEST, headers: { Accept: 'text/csv' } });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return csvRows(await response.text());
}

/** The data dates; `null` when they cannot be read (the figures then go without a date). */
export async function readDates(fetchFn: BillingFetch): Promise<DataDates | null> {
  try {
    const response = await fetchFn(DATA_DATES_FILE, { ...REQUEST, headers: { Accept: 'application/json' } });
    return response.ok ? parseDataDates(await response.json()) : null;
  } catch {
    return null;
  }
}

/** The minister's post the figures describe: the current one that started last, else the newest. */
export function postOf(people: readonly MinisterPost[], personId: string): MinisterPost | null {
  const own = people.filter((p) => p.personId === personId);
  return currentMinisters(own)[0] ?? [...own].sort((a, b) => b.from.localeCompare(a.from))[0] ?? null;
}

/** 1 for the ministry with the most bills; equal counts share a rank. */
function rankOf(rows: readonly MinistryYear[], bills: number): number {
  return 1 + rows.filter((r) => r.bills > bills).length;
}

function ordinal(rank: number, text: Translate): string {
  return rank <= LAST_ORDINAL ? text(`profiles.minister.ordinals.${rank}`) : String(rank);
}

function summaryOf(post: MinisterPost, own: MinistryYear | undefined, rank: number, year: number, context: ViewContext): string {
  const { text } = context;
  const since = post.from ? formatDataDate(post.from, context.lang) : '';
  const first = text('profiles.minister.summary', {
    name: post.name, title: ministerTitle(post.title, text), party: partyFullName(post.party, text), since,
    count: post.bills === null ? text('dashboardFramework.na.value') : show(context, post.bills, 'count'),
  });
  if (!own) return first;
  const values = { ministry: ministryLong(post.ministry, text), bills: show(context, own.bills, 'count'), year };
  const second = rank === 1
    ? text('profiles.minister.ministryTop', values)
    : text('profiles.minister.ministry', { ...values, rank: ordinal(rank, text) });
  return `${first} ${second}`;
}

function figuresOf(post: MinisterPost, own: MinistryYear | undefined, year: number, text: Translate): Figure[] {
  const figure = (key: string, label: string, value: number | null, reason: string): Figure =>
    ({ key, label, value, unit: 'count', previous: null, ...(value === null ? { reason } : {}) });
  return [
    figure('bills', text('profiles.minister.figure.bills'), post.bills, 'profiles.minister.na.bills'),
    figure('documents', text('profiles.minister.figure.documents'), post.documentsLastYear, 'profiles.minister.na.documents'),
    figure('days', text('profiles.minister.figure.days'), post.days, 'profiles.minister.na.days'),
    figure('ministry', text('profiles.minister.figure.ministry', { ministry: ministryLong(post.ministry, text), year }),
      own?.bills ?? null, 'profiles.minister.na.ministry'),
  ];
}

function comparisonOf(rows: readonly MinistryYear[], own: MinistryYear | undefined, rank: number, year: number,
  asOf: string | null, text: Translate): NonNullable<PersonFile['comparison']> {
  const shown = rows.slice(0, BAR_MINISTRIES);
  if (own && !shown.includes(own)) shown.push(own);
  const title = !own
    ? text('profiles.minister.bars.titleNone', { year })
    : rank === 1
      ? text('profiles.minister.bars.titleTop', { year })
      : text('profiles.minister.bars.title', { rank: ordinal(rank, text), year });
  return {
    title,
    note: text('profiles.minister.bars.note', { year }),
    asOf,
    unit: 'count',
    bars: shown.map((r) => {
      const name = ministryShort(r.ministry, text);
      return { label: r === own ? text('profiles.minister.bars.own', { ministry: name }) : name, value: r.bills };
    }),
  };
}

/** Build a minister's profile figures from the prepared rows; `null` when the minister has no post in them. */
export function ministerFile(personId: string, peopleRows: readonly CSVRow[], billsRows: readonly CSVRow[], dates: DataDates | null,
  context: ViewContext): PersonFile | null {
  const post = postOf(parseMinistersPeople(peopleRows), personId);
  if (!post) return null;
  const bills = parseMinistersBills(billsRows);
  const year = Math.max(...bills.map((b) => b.year));
  const rows = Number.isFinite(year) ? ministriesOf(bills, year) : [];
  const own = rows.find((r) => r.ministry === post.ministry);
  const rank = own ? rankOf(rows, own.bills) : 0;
  const date = (path: string): string | null => (dates ? dataDateFor(dates, path) : null);
  return {
    asOf: date(MINISTERS_SOURCES.people.path),
    summary: summaryOf(post, own, rank, year, context),
    figures: figuresOf(post, own, year, context.text),
    comparison: rows.length > 0 ? comparisonOf(rows, own, rank, year, date(MINISTERS_SOURCES.bills.path), context.text) : null,
  };
}

/** What reading a minister's figures gave: the figures, nothing for this minister, or a failed load. */
export type MinisterRead = { readonly ok: true; readonly file: PersonFile | null } | { readonly ok: false };

/** Read the Ministers files and build a minister's figures; a file that does not load gives the failed result. */
export async function readMinisterFigures(fetchFn: BillingFetch, personId: string, context: ViewContext): Promise<MinisterRead> {
  try {
    const [people, bills, dates] = await Promise.all([
      readCsv(fetchFn, MINISTERS_SOURCES.people.path), readCsv(fetchFn, MINISTERS_SOURCES.bills.path), readDates(fetchFn),
    ]);
    return { ok: true, file: ministerFile(personId, people, bills, dates, context) };
  } catch (error) {
    console.warn(`Minister figures for ${personId} could not be read:`, error);
    return { ok: false };
  }
}
