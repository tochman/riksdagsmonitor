/**
 * @module DashboardViews/Summaries/Committees
 * @description The Committees dashboard's prepared files (US-0106 U10,
 * US9.1): documents per committee and complete year, reports decided per
 * year with the decisions settled by a vote, reports per committee and
 * quarter, and each committee's newest decided reports. The builders run at
 * build time over the yearly committee documents and the 11 MB committee
 * decisions export (one row per decision point, several per report); the
 * views read the small files with the parsers here.
 *
 * A report is keyed on its session and number (`rm`, `committee_report`),
 * because numbers such as SoU37 repeat in later sessions. A decision point
 * counts as decided only when `decision_type` is `acklamation` or `röstning`;
 * a blank or `-` type is a point the export has no decision for yet, never
 * an acclamation.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvSource } from '../../dashboard-framework/types.js';
import type { CsvRow, ParseResult } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber, cellText } from '../shared.js';
import type { SummaryTable } from './common.js';

/** The Committees files under `cia-data/`. */
export const COMMITTEES_FILES = {
  documents: 'summaries/committees-documents.csv',
  decisions: 'summaries/committees-decisions.csv',
  quarters: 'summaries/committees-quarters.csv',
  latest: 'summaries/committees-latest.csv',
} as const;

/** The Committees files as view sources (site-only, so no GitHub fallback). */
export const COMMITTEES_SOURCES = {
  documents: { path: `/cia-data/${COMMITTEES_FILES.documents}` },
  decisions: { path: `/cia-data/${COMMITTEES_FILES.decisions}` },
  quarters: { path: `/cia-data/${COMMITTEES_FILES.quarters}` },
  latest: { path: `/cia-data/${COMMITTEES_FILES.latest}` },
} as const satisfies Record<string, CsvSource>;

/** The export columns the builders read; a missing one fails the build. */
export const COMMITTEES_EXPORT_COLUMNS = {
  documents: ['year', 'committee', 'doc_count'],
  decisions: ['embedded_id_id', 'title', 'committee_report', 'rm', 'org', 'created_date', 'public_date', 'decision_type', 'winner'],
} as const;

/** How many newest decided reports each committee keeps for the drill-down. */
export const LATEST_PER_COMMITTEE = 5;

/** A committee: its code as the Riksdag writes it, and the id of its name text. */
export interface CommitteeInfo {
  readonly code: string;
  readonly key: string;
}

const committee = (code: string): CommitteeInfo => ({ code, key: code.toLowerCase().replace(/ö/g, 'o') });

/**
 * The standing committees, the joint Foreign Affairs and Defence committee,
 * and the Law and Housing committees that closed in 2006 (they appear in the
 * early years of the documents export).
 */
export const COMMITTEES: readonly CommitteeInfo[] = [
  'AU', 'CU', 'FiU', 'FöU', 'JuU', 'KU', 'KrU', 'MJU', 'NU', 'SfU', 'SkU', 'SoU', 'TU', 'UbU', 'UU', 'UFöU', 'LU', 'BoU',
].map(committee);

const BY_UPPER = new Map(COMMITTEES.map((info) => [info.code.toUpperCase(), info]));

/** The committee a code names, whatever its case (`FIU` and `FiU` are both FiU); `null` for anything else. */
export function committeeOf(code: string): CommitteeInfo | null {
  return BY_UPPER.get(code.trim().toUpperCase()) ?? null;
}

/** A document count from the yearly export. */
export interface CommitteeDocumentCount {
  readonly committee: string;
  readonly year: number;
  readonly documents: number;
}

/** How a decision point was settled. */
export type DecisionKind = 'acclamation' | 'vote';

/** One decision point of a committee report. */
export interface CommitteeDecisionPoint {
  readonly documentId: string;
  readonly title: string;
  readonly report: string;
  readonly session: string;
  readonly committee: string;
  readonly createdDate: string;
  readonly publicDate: string;
  /** `null`: the export records no decision for this point yet. */
  readonly kind: DecisionKind | null;
  readonly committeeWon: boolean;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function field(row: CsvRow, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? '' : String(value).trim();
}

/** The records `map` makes of `rows`; a row it returns `null` for is skipped and counted. */
function parsed<T>(rows: readonly CsvRow[], map: (row: CsvRow) => T | null): ParseResult<T> {
  const records = rows.map(map).filter((record): record is T => record !== null);
  const skipped = rows.length - records.length;
  return { records, skipped, reasons: skipped > 0 ? { 'missing-field': skipped } : {} };
}

/** Rows of the yearly committee documents; departments and other bodies are skipped. */
export function parseCommitteeDocumentRows(rows: readonly CsvRow[]): ParseResult<CommitteeDocumentCount> {
  return parsed(rows, (row) => {
    const info = committeeOf(field(row, 'committee'));
    const year = Number(field(row, 'year'));
    const documents = Number(field(row, 'doc_count'));
    if (!info || !Number.isInteger(year) || field(row, 'doc_count') === '' || !Number.isFinite(documents)) return null;
    return { committee: info.code, year, documents };
  });
}

function decisionKind(type: string): DecisionKind | null {
  if (type === 'acklamation') return 'acclamation';
  if (type === 'röstning') return 'vote';
  return null;
}

/** Rows of the committee decisions; rows without a report, a known committee or a public date are skipped. */
export function parseCommitteeDecisionRows(rows: readonly CsvRow[]): ParseResult<CommitteeDecisionPoint> {
  return parsed(rows, (row) => {
    const info = committeeOf(field(row, 'org'));
    const report = field(row, 'committee_report');
    const session = field(row, 'rm');
    const publicDate = field(row, 'public_date');
    if (!info || !report || !session || !ISO_DATE.test(publicDate)) return null;
    return {
      documentId: field(row, 'embedded_id_id'),
      title: field(row, 'title'),
      report,
      session,
      committee: info.code,
      createdDate: field(row, 'created_date'),
      publicDate,
      kind: decisionKind(field(row, 'decision_type')),
      committeeWon: field(row, 'winner') === 'utskottet',
    };
  });
}

const reportKey = (point: CommitteeDecisionPoint): string => `${point.session}|${point.report}`;
const byCode = (a: string, b: string): number => a.localeCompare(b, 'sv');

/** Documents per committee and year, for the complete years up to `lastFullYear`. */
export function committeeDocumentsSummary(counts: readonly CommitteeDocumentCount[], lastFullYear: number): SummaryTable {
  const sums = new Map<string, CommitteeDocumentCount>();
  for (const count of counts) {
    if (count.year > lastFullYear) continue;
    const key = `${count.year}|${count.committee}`;
    const documents = (sums.get(key)?.documents ?? 0) + count.documents;
    sums.set(key, { committee: count.committee, year: count.year, documents });
  }
  const rows = [...sums.values()].sort((a, b) => a.year - b.year || byCode(a.committee, b.committee));
  return { columns: ['committee', 'year', 'documents'], rows: rows.map((r) => [r.committee, r.year, r.documents]) };
}

interface YearTally {
  reports: Set<string>;
  decisions: number;
  byVote: number;
  committeeWon: number;
}

/** Per year of the public date: reports decided, decided points, points settled by a vote, points the committee won. */
export function committeeDecisionsSummary(points: readonly CommitteeDecisionPoint[]): SummaryTable {
  const years = new Map<number, YearTally>();
  for (const point of points) {
    if (point.kind === null) continue;
    const year = Number(point.publicDate.slice(0, 4));
    const tally = years.get(year) ?? { reports: new Set<string>(), decisions: 0, byVote: 0, committeeWon: 0 };
    tally.reports.add(reportKey(point));
    tally.decisions += 1;
    if (point.kind === 'vote') tally.byVote += 1;
    if (point.committeeWon) tally.committeeWon += 1;
    years.set(year, tally);
  }
  return {
    columns: ['year', 'reports_decided', 'decisions', 'by_vote', 'committee_won'],
    rows: [...years.entries()].sort(([a], [b]) => a - b)
      .map(([year, t]) => [year, t.reports.size, t.decisions, t.byVote, t.committeeWon]),
  };
}

/** The earliest point of each report (session and number). */
function firstPointOfEachReport(points: readonly CommitteeDecisionPoint[]): CommitteeDecisionPoint[] {
  const first = new Map<string, CommitteeDecisionPoint>();
  for (const point of points) {
    const key = reportKey(point);
    const seen = first.get(key);
    if (!seen || point.createdDate < seen.createdDate) first.set(key, point);
  }
  return [...first.values()];
}

/** Reports per committee and quarter of their created date, for the complete years up to `lastFullYear`. */
export function committeeQuartersSummary(points: readonly CommitteeDecisionPoint[], lastFullYear: number): SummaryTable {
  const counts = new Map<string, { committee: string; year: number; quarter: number; reports: number }>();
  for (const report of firstPointOfEachReport(points)) {
    if (!ISO_DATE.test(report.createdDate)) continue;
    const year = Number(report.createdDate.slice(0, 4));
    if (year > lastFullYear) continue;
    const quarter = Math.floor((Number(report.createdDate.slice(5, 7)) - 1) / 3) + 1;
    const key = `${year}|${report.committee}|${quarter}`;
    const reports = (counts.get(key)?.reports ?? 0) + 1;
    counts.set(key, { committee: report.committee, year, quarter, reports });
  }
  const rows = [...counts.values()].sort((a, b) => a.year - b.year || byCode(a.committee, b.committee) || a.quarter - b.quarter);
  return { columns: ['committee', 'year', 'quarter', 'reports'], rows: rows.map((r) => [r.committee, r.year, r.quarter, r.reports]) };
}

/** A decided report: by vote when any of its points went to a vote; won when the committee won every decided point. */
interface DecidedReport {
  readonly point: CommitteeDecisionPoint;
  kind: DecisionKind;
  committeeWon: boolean;
}

function decidedReports(points: readonly CommitteeDecisionPoint[]): DecidedReport[] {
  const reports = new Map<string, DecidedReport>();
  for (const point of points) {
    if (point.kind === null) continue;
    const key = reportKey(point);
    const report = reports.get(key);
    if (!report) {
      reports.set(key, { point, kind: point.kind, committeeWon: point.committeeWon });
      continue;
    }
    if (point.kind === 'vote') report.kind = 'vote';
    report.committeeWon &&= point.committeeWon;
  }
  return [...reports.values()];
}

/** The newest first; on the same day the higher report number first, so the order is stable. */
function newestFirst(a: DecidedReport, b: DecidedReport): number {
  return b.point.publicDate.localeCompare(a.point.publicDate)
    || b.point.session.localeCompare(a.point.session)
    || b.point.report.localeCompare(a.point.report, 'sv', { numeric: true });
}

/** The Riksdag's page for a document id, or `''` without one. */
export function reportLink(documentId: string): string {
  return documentId ? `https://data.riksdagen.se/dokument/${encodeURIComponent(documentId)}.html` : '';
}

/** Each committee's newest decided reports, newest first, with how each was decided and its link. */
export function committeeLatestSummary(points: readonly CommitteeDecisionPoint[], limit = LATEST_PER_COMMITTEE): SummaryTable {
  const byCommittee = new Map<string, DecidedReport[]>();
  for (const report of decidedReports(points)) {
    byCommittee.set(report.point.committee, [...(byCommittee.get(report.point.committee) ?? []), report]);
  }
  const rows = [...byCommittee.keys()].sort(byCode).flatMap((code) => byCommittee.get(code)!.sort(newestFirst).slice(0, limit)
    .map(({ point, kind, committeeWon }) => [
      code, point.report, point.title, point.publicDate, kind, committeeWon ? 'yes' : 'no', reportLink(point.documentId),
    ]));
  return { columns: ['committee', 'report', 'title', 'date', 'decided', 'committee_won', 'link'], rows };
}

/** The newest public date of a decided point; `null` when none is decided. */
export function newestDecisionDate(points: readonly CommitteeDecisionPoint[]): string | null {
  let newest: string | null = null;
  for (const point of points) {
    if (point.kind !== null && (newest === null || point.publicDate > newest)) newest = point.publicDate;
  }
  return newest;
}

// ─── Parsers of the prepared files, for the views ─────────────────────────────

/** A row of `committees-decisions.csv`. */
export interface DecisionYear {
  readonly year: number;
  readonly reportsDecided: number;
  readonly decisions: number;
  readonly byVote: number;
  readonly committeeWon: number;
}

/** A row of `committees-quarters.csv`. */
export interface CommitteeQuarter {
  readonly committee: string;
  readonly year: number;
  readonly quarter: number;
  readonly reports: number;
}

/** A row of `committees-latest.csv`. */
export interface LatestReport {
  readonly committee: string;
  readonly report: string;
  readonly title: string;
  readonly date: string;
  readonly kind: DecisionKind;
  readonly committeeWon: boolean;
  /** `''` when the report has no document id. */
  readonly link: string;
}

function counts(row: CSVRow, keys: readonly string[]): number[] | null {
  const values = keys.map((key) => cellNumber(row, key));
  return values.every((value): value is number => value !== null) ? values : null;
}

/** Rows of `committees-documents.csv`; unreadable rows are skipped, never counted as 0. */
export function parseDocumentsSummary(rows: readonly CSVRow[]): CommitteeDocumentCount[] {
  return rows.flatMap((row) => {
    const values = counts(row, ['year', 'documents']);
    const code = cellText(row, 'committee');
    return values && code ? [{ committee: code, year: values[0]!, documents: values[1]! }] : [];
  });
}

/** Rows of `committees-decisions.csv`. */
export function parseDecisionsSummary(rows: readonly CSVRow[]): DecisionYear[] {
  return rows.flatMap((row) => {
    const values = counts(row, ['year', 'reports_decided', 'decisions', 'by_vote', 'committee_won']);
    if (!values) return [];
    const [year, reportsDecided, decisions, byVote, committeeWon] = values as [number, number, number, number, number];
    return [{ year, reportsDecided, decisions, byVote, committeeWon }];
  });
}

/** Rows of `committees-quarters.csv`. */
export function parseQuartersSummary(rows: readonly CSVRow[]): CommitteeQuarter[] {
  return rows.flatMap((row) => {
    const values = counts(row, ['year', 'quarter', 'reports']);
    const code = cellText(row, 'committee');
    if (!values || !code) return [];
    const [year, quarter, reports] = values as [number, number, number];
    return [{ committee: code, year, quarter, reports }];
  });
}

/** Rows of `committees-latest.csv`; a row without a known way of deciding is skipped. */
export function parseLatestSummary(rows: readonly CSVRow[]): LatestReport[] {
  return rows.flatMap((row) => {
    const decided = cellText(row, 'decided');
    const code = cellText(row, 'committee');
    if ((decided !== 'acclamation' && decided !== 'vote') || !code) return [];
    return [{
      committee: code,
      report: cellText(row, 'report'),
      title: cellText(row, 'title'),
      date: cellText(row, 'date'),
      kind: decided,
      committeeWon: cellText(row, 'committee_won') === 'yes',
      link: cellText(row, 'link'),
    }];
  });
}
