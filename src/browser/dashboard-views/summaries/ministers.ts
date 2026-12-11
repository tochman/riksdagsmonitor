/**
 * @module DashboardViews/Summaries/Ministers
 * @description The Ministers dashboard's prepared files (US-0106 U11,
 * US10.1, US10.2), built by the prebuild and read back by the views and the
 * minister profiles.
 *
 * - `ministers-bills.csv` holds, for each full year of the ministry export,
 *   the government bills each ministry sent to the Riksdag (the export's
 *   `propositions`; its `government_bills` is 0 on every row, open point 5)
 *   and its share of the year's total (a percentage with four decimals). A
 *   year is full when the export's oldest document that year is from January
 *   and its newest from December, judged from the export's own document
 *   dates, never the build date (2023 starts in September, 2026 ends in June).
 * - `ministers-people.csv` holds every post a minister held during the full
 *   years, and every current post: person id (text, leading zero kept),
 *   name, title, party, ministry, the post's dates, whether it is held now,
 *   its days, the minister's documents in the last year, the government
 *   bills they have put to the Riksdag as a minister (`total_propositions`,
 *   every post they have held, open point 4) and whether they have a
 *   minister profile page (every current minister has one, U2).
 * - `ministers-history.csv` holds the government bills of each ministry per
 *   year from {@link HISTORY_FIRST_YEAR} to the newest full year, from the
 *   ministry rows of the annual documents export, under the name each
 *   ministry had then (open point 8).
 *
 * The builder module reads the four exports with the parsers here and checks
 * the records; the views read the small prepared files with the parsers at
 * the end. A value that cannot be given is empty, never 0 (FR2.4).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvSource } from '../../dashboard-framework/types.js';
import type { CsvRow, ParseResult } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber, cellText } from '../shared.js';
import type { SummaryTable } from './common.js';
import { PROFILE_EXPORTS, personIdOf, textKeyOf } from './profiles.js';

/** The Ministers files under `cia-data/`. */
export const MINISTERS_FILES = {
  bills: 'summaries/ministers-bills.csv',
  people: 'summaries/ministers-people.csv',
  history: 'summaries/ministers-history.csv',
} as const;

/** The Ministers files as view sources (site-only, so no GitHub fallback). */
export const MINISTERS_SOURCES = {
  bills: { path: `/cia-data/${MINISTERS_FILES.bills}` },
  people: { path: `/cia-data/${MINISTERS_FILES.people}` },
  history: { path: `/cia-data/${MINISTERS_FILES.history}` },
} as const satisfies Record<string, CsvSource>;

/** The CIA exports the builders read, relative to the CIA data directory. */
export const MINISTERS_EXPORTS = {
  bills: 'ministry/distribution_ministry_productivity_matrix.csv',
  spans: 'ministry/view_ministry_productivity_matrix_sample.csv',
  roles: PROFILE_EXPORTS.ministers,
  history: 'distribution_annual_committee_documents.csv',
} as const;

/** The export columns the builders read; a missing one fails the build. */
export const MINISTERS_EXPORT_COLUMNS = {
  bills: ['ministry_name', 'year', 'propositions'],
  spans: ['name', 'year', 'earliest_document', 'latest_document'],
  roles: [
    'detail', 'role_code', 'first_name', 'last_name', 'from_date', 'to_date', 'person_id', 'party',
    'total_days_served', 'active', 'documents_last_year', 'total_propositions',
  ],
  history: ['year', 'committee', 'doc_count'],
} as const;

/** The since-2015 chart starts here: the annual documents export holds only part of 2014. */
export const HISTORY_FIRST_YEAR = 2015;

/** A ministry: its Swedish name as the exports write it, the id of its name texts, and whether it exists now. */
export interface MinistryInfo {
  readonly name: string;
  readonly key: string;
  readonly current: boolean;
}

const CURRENT_MINISTRIES = [
  'Statsrådsberedningen', 'Arbetsmarknadsdepartementet', 'Finansdepartementet', 'Försvarsdepartementet',
  'Justitiedepartementet', 'Klimat- och näringslivsdepartementet', 'Kulturdepartementet',
  'Landsbygds- och infrastrukturdepartementet', 'Socialdepartementet', 'Utbildningsdepartementet', 'Utrikesdepartementet',
];

/** Ministries the government has since renamed or merged, which the since-2015 chart names as they were. */
const FORMER_MINISTRIES = ['Infrastrukturdepartementet', 'Miljödepartementet', 'Miljö- och energidepartementet', 'Näringsdepartementet'];

/** Every ministry the Ministers files may name. */
export const MINISTRIES: readonly MinistryInfo[] = [
  ...CURRENT_MINISTRIES.map((name) => ({ name, key: textKeyOf(name), current: true })),
  ...FORMER_MINISTRIES.map((name) => ({ name, key: textKeyOf(name), current: false })),
];

const BY_NAME = new Map(MINISTRIES.map((info) => [info.name, info]));

/** The ministry an export names; `null` for any other name. */
export function ministryOf(name: string): MinistryInfo | null {
  return BY_NAME.get(name.trim()) ?? null;
}

/** Whether a name in the annual documents export is a ministry's (a committee or the chamber is not). */
export function looksLikeMinistry(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.endsWith('departementet') || trimmed === 'Statsrådsberedningen';
}

// ─── The exports' records ─────────────────────────────────────────────────────

/** The government bills one ministry sent in one year (ministry export). */
export interface MinistryBills {
  readonly ministry: string;
  readonly year: number;
  readonly bills: number;
}

/** One ministry's oldest and newest document in one year (ministry sample export). */
export interface MinistrySpan {
  readonly year: number;
  readonly earliest: string;
  readonly latest: string;
}

/** One post of one minister (government role export). */
export interface MinisterRole {
  readonly personId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly title: string;
  readonly ministry: string;
  readonly party: string;
  readonly from: string;
  readonly to: string;
  /** `active = t`: the post held now. */
  readonly active: boolean;
  readonly days: number | null;
  readonly documentsLastYear: number | null;
  /** Government bills put to the Riksdag as a minister, in every post (`total_propositions`). */
  readonly bills: number | null;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;

function field(row: CsvRow, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? '' : String(value).trim();
}

function numberOf(row: CsvRow, key: string): number | null {
  const cell = field(row, key);
  const value = Number(cell);
  return cell === '' || !Number.isFinite(value) ? null : value;
}

const dayOf = (value: string): string => (ISO_DAY.test(value) ? value.slice(0, 10) : '');

/** The records `map` makes of `rows`; a row it returns `null` for is skipped and counted. */
function parsed<T>(rows: readonly CsvRow[], map: (row: CsvRow) => T | null): ParseResult<T> {
  const records = rows.map(map).filter((record): record is T => record !== null);
  const skipped = rows.length - records.length;
  return { records, skipped, reasons: skipped > 0 ? { 'missing-field': skipped } : {} };
}

/** Rows of the ministry export; a row without a ministry, a year or a bill count is skipped. */
export function parseMinistryBillRows(rows: readonly CsvRow[]): ParseResult<MinistryBills> {
  return parsed(rows, (row) => {
    const ministry = field(row, 'ministry_name');
    const year = numberOf(row, 'year');
    const bills = numberOf(row, 'propositions');
    if (!ministry || year === null || !Number.isInteger(year) || bills === null) return null;
    return { ministry, year, bills };
  });
}

/** Rows of the ministry sample export; a row without a year or both document dates is skipped. */
export function parseMinistrySpanRows(rows: readonly CsvRow[]): ParseResult<MinistrySpan> {
  return parsed(rows, (row) => {
    const year = numberOf(row, 'year');
    const earliest = dayOf(field(row, 'earliest_document'));
    const latest = dayOf(field(row, 'latest_document'));
    if (year === null || !Number.isInteger(year) || !earliest || !latest) return null;
    return { year, earliest, latest };
  });
}

/** Rows of the government role export; none is skipped (the builder decides which posts it keeps, and checks them). */
export function parseMinisterRoleRows(rows: readonly CsvRow[]): ParseResult<MinisterRole> {
  return {
    records: rows.map((row) => ({
      personId: personIdOf(row),
      firstName: field(row, 'first_name'),
      lastName: field(row, 'last_name'),
      title: field(row, 'role_code'),
      ministry: field(row, 'detail'),
      party: field(row, 'party'),
      from: dayOf(field(row, 'from_date')),
      to: dayOf(field(row, 'to_date')),
      active: field(row, 'active') === 't',
      days: numberOf(row, 'total_days_served'),
      documentsLastYear: numberOf(row, 'documents_last_year'),
      bills: numberOf(row, 'total_propositions'),
    })),
    skipped: 0,
    reasons: {},
  };
}

/** The ministry rows of the annual documents export; committees and the chamber are skipped. */
export function parseMinistryHistoryRows(rows: readonly CsvRow[]): ParseResult<MinistryBills> {
  return parsed(rows, (row) => {
    const ministry = field(row, 'committee');
    const year = numberOf(row, 'year');
    const bills = numberOf(row, 'doc_count');
    if (!looksLikeMinistry(ministry) || year === null || !Number.isInteger(year) || bills === null) return null;
    return { ministry, year, bills };
  });
}

// ─── The builders ─────────────────────────────────────────────────────────────

const byName = (a: string, b: string): number => a.localeCompare(b, 'sv');

/**
 * The full years of the ministry export, oldest first: years whose oldest
 * document is from January and whose newest is from December.
 */
export function fullYears(spans: readonly MinistrySpan[]): number[] {
  const years = new Map<number, { earliest: string; latest: string }>();
  for (const span of spans) {
    const seen = years.get(span.year);
    years.set(span.year, {
      earliest: !seen || span.earliest < seen.earliest ? span.earliest : seen.earliest,
      latest: !seen || span.latest > seen.latest ? span.latest : seen.latest,
    });
  }
  return [...years.entries()]
    .filter(([, span]) => span.earliest.slice(5, 7) === '01' && span.latest.slice(5, 7) === '12')
    .map(([year]) => year)
    .sort((a, b) => a - b);
}

/** A share of a total, 0–100 with four decimals; `null` without a total. */
function shareOf(part: number, total: number): number | null {
  return total > 0 ? Math.round((part / total) * 1_000_000) / 10_000 : null;
}

/** The sum of the counts per year and ministry, in year order, most first, equal counts by name. */
function perYearAndMinistry(counts: readonly MinistryBills[], keep: (year: number) => boolean): MinistryBills[] {
  const sums = new Map<string, MinistryBills>();
  for (const count of counts) {
    if (!keep(count.year)) continue;
    const key = `${count.year}|${count.ministry}`;
    sums.set(key, { ministry: count.ministry, year: count.year, bills: (sums.get(key)?.bills ?? 0) + count.bills });
  }
  return [...sums.values()].sort((a, b) => a.year - b.year || b.bills - a.bills || byName(a.ministry, b.ministry));
}

/** The bills per ministry for the full years, with each ministry's share of its year's total. */
export function ministersBillsSummary(counts: readonly MinistryBills[], years: readonly number[]): SummaryTable {
  const full = new Set(years);
  const rows = perYearAndMinistry(counts, (year) => full.has(year));
  const totals = new Map<number, number>();
  for (const row of rows) totals.set(row.year, (totals.get(row.year) ?? 0) + row.bills);
  return {
    columns: ['year', 'ministry', 'bills', 'share'],
    rows: rows.map((r) => [r.year, r.ministry, r.bills, shareOf(r.bills, totals.get(r.year) ?? 0) ?? '']),
  };
}

/** Whether a post was held at some time from the start of `first` to the end of `last`, or is held now. */
export function heldInYears(role: MinisterRole, first: number, last: number): boolean {
  if (role.active) return true;
  return role.to !== '' && role.to >= `${first}-01-01` && (role.from === '' || role.from <= `${last}-12-31`);
}

const cell = (value: number | null): number | string => value ?? '';

/**
 * The posts as a table, in person id order and each person's newest post
 * first. `withProfile` holds the people with a minister profile page.
 */
export function ministersPeopleSummary(roles: readonly MinisterRole[], withProfile: ReadonlySet<string>): SummaryTable {
  const rows = [...roles].sort((a, b) => a.personId.localeCompare(b.personId) || b.from.localeCompare(a.from) || b.to.localeCompare(a.to));
  return {
    columns: ['person_id', 'name', 'title', 'party', 'ministry', 'from', 'to', 'active', 'days', 'documents_last_year', 'bills', 'profile'],
    rows: rows.map((r) => [
      r.personId, `${r.firstName} ${r.lastName}`, r.title, r.party, r.ministry, r.from, r.to, r.active ? 'yes' : 'no',
      cell(r.days), cell(r.documentsLastYear), cell(r.bills), withProfile.has(r.personId) ? 'yes' : 'no',
    ]),
  };
}

/** The bills per ministry and year from `first` to `last`, under the names of the time. */
export function ministersHistorySummary(counts: readonly MinistryBills[], first: number, last: number): SummaryTable {
  const rows = perYearAndMinistry(counts, (year) => year >= first && year <= last)
    .sort((a, b) => a.year - b.year || byName(a.ministry, b.ministry));
  return { columns: ['year', 'ministry', 'bills'], rows: rows.map((r) => [r.year, r.ministry, r.bills]) };
}

// ─── Parsers of the prepared files, for the views ─────────────────────────────

/** A row of `ministers-bills.csv`. */
export interface MinistryYear {
  readonly year: number;
  readonly ministry: string;
  readonly bills: number;
  /** Share of the year's bills, 0–100; `null` when the file has none. */
  readonly share: number | null;
}

/** A row of `ministers-people.csv`. */
export interface MinisterPost {
  readonly personId: string;
  readonly name: string;
  readonly title: string;
  readonly party: string;
  readonly ministry: string;
  readonly from: string;
  /** The post's last day; for a post held now, the day the export's posts run to. */
  readonly to: string;
  readonly active: boolean;
  readonly days: number | null;
  readonly documentsLastYear: number | null;
  /** Government bills put to the Riksdag as a minister, in every post. */
  readonly bills: number | null;
  /** Whether the minister has a minister profile page. */
  readonly profile: boolean;
}

/** Rows of `ministers-bills.csv`; a row without a year, a ministry or a bill count is skipped, never counted as 0. */
export function parseMinistersBills(rows: readonly CSVRow[]): MinistryYear[] {
  return rows.flatMap((row) => {
    const year = cellNumber(row, 'year');
    const bills = cellNumber(row, 'bills');
    const ministry = cellText(row, 'ministry');
    return year === null || bills === null || !ministry ? [] : [{ year, ministry, bills, share: cellNumber(row, 'share') }];
  });
}

/** Rows of `ministers-people.csv`, read as text so person ids keep their leading zeros; a row without an id or name is skipped. */
export function parseMinistersPeople(rows: readonly CSVRow[]): MinisterPost[] {
  return rows.flatMap((row) => {
    const personId = cellText(row, 'person_id');
    const name = cellText(row, 'name');
    if (!personId || !name) return [];
    return [{
      personId,
      name,
      title: cellText(row, 'title'),
      party: cellText(row, 'party'),
      ministry: cellText(row, 'ministry'),
      from: cellText(row, 'from'),
      to: cellText(row, 'to'),
      active: cellText(row, 'active') === 'yes',
      days: cellNumber(row, 'days'),
      documentsLastYear: cellNumber(row, 'documents_last_year'),
      bills: cellNumber(row, 'bills'),
      profile: cellText(row, 'profile') === 'yes',
    }];
  });
}

/** Rows of `ministers-history.csv`. */
export function parseMinistersHistory(rows: readonly CSVRow[]): MinistryBills[] {
  return rows.flatMap((row) => {
    const year = cellNumber(row, 'year');
    const bills = cellNumber(row, 'bills');
    const ministry = cellText(row, 'ministry');
    return year === null || bills === null || !ministry ? [] : [{ year, ministry, bills }];
  });
}
