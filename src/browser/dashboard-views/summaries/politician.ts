/**
 * @module DashboardViews/Summaries/Politician
 * @description The Politician dashboard's prepared file (US-0106 U12,
 * US11.1, US11.2), built by the prebuild and read back by the Politician
 * views and the member profiles.
 *
 * `politician-members.csv` holds one row per serving member of the Riksdag
 * (`active_parliament = t` in the member export): person id (text, leading
 * zero kept), name, party, days in the Riksdag, documents written in the last
 * year and in all (`documents_last_year`, `total_documents`) and the date of
 * the member's newest document (`last_document_date`), from the member export;
 * and votes cast, the share of votes missed and the share of votes against the
 * party line in the last year (`annual_vote_count`, `annual_absence_rate`,
 * `annual_rebel_rate`), from the member risk summary. A serving member who is
 * not in the risk summary has empty vote fields and `in_risk_summary = no`.
 * The risk summary's own `documents_last_year` is not read: it is 0 on most
 * rows. Every serving member has a profile page (U2), so `profile` is `yes`.
 *
 * The builder module reads the two exports with the parsers here and checks
 * the records; the views and the profiles read the small prepared file with
 * {@link parsePoliticianMembers}. A value that cannot be given is empty,
 * never 0 (FR2.4).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvSource } from '../../dashboard-framework/types.js';
import type { CsvRow, ParseResult } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber, cellText } from '../shared.js';
import type { SummaryTable } from './common.js';
import { PROFILE_EXPORTS, personIdOf } from './profiles.js';

/** The Politician file under `cia-data/`. */
export const POLITICIAN_FILES = {
  members: 'summaries/politician-members.csv',
} as const;

/** The Politician file as a view source (site-only, so no GitHub fallback). */
export const POLITICIAN_SOURCES = {
  members: { path: `/cia-data/${POLITICIAN_FILES.members}` },
} as const satisfies Record<string, CsvSource>;

/** The CIA exports the builder reads, relative to the CIA data directory. */
export const POLITICIAN_EXPORTS = {
  members: PROFILE_EXPORTS.members,
  risk: PROFILE_EXPORTS.risk,
} as const;

/** The export columns the builder reads; a missing one fails the build. */
export const POLITICIAN_EXPORT_COLUMNS = {
  members: [
    'person_id', 'first_name', 'last_name', 'party', 'total_days_served_parliament', 'active_parliament',
    'total_documents', 'documents_last_year', 'last_document_date',
  ],
  risk: ['person_id', 'latest_violation_date', 'annual_absence_rate', 'annual_rebel_rate', 'annual_vote_count'],
} as const;

/** The prepared file's columns, in order. */
export const POLITICIAN_MEMBER_COLUMNS = [
  'person_id', 'name', 'party', 'days', 'documents_last_year', 'documents_total', 'last_document',
  'votes_last_year', 'absence_rate', 'rebel_rate', 'in_risk_summary', 'profile',
] as const;

// ─── The exports' records ─────────────────────────────────────────────────────

/** One row of the member export. */
export interface PoliticianMemberRecord {
  readonly personId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly party: string;
  readonly days: number | null;
  /** `active_parliament = t`: a serving member. */
  readonly serving: boolean;
  readonly documentsTotal: number | null;
  readonly documentsLastYear: number | null;
  /** The member's newest document, `YYYY-MM-DD`, or empty. */
  readonly lastDocument: string;
}

/** One row of the member risk summary. */
export interface PoliticianRiskRecord {
  readonly personId: string;
  readonly votes: number | null;
  readonly absenceRate: number | null;
  readonly rebelRate: number | null;
  /** The row's newest sign date, `YYYY-MM-DD`, or `null`. */
  readonly latestDate: string | null;
}

function text(row: CsvRow, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? '' : String(value).trim();
}

function numberOf(row: CsvRow, key: string): number | null {
  const value = row[key];
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const cell = text(row, key);
  const parsed = Number(cell);
  return cell === '' || !Number.isFinite(parsed) ? null : parsed;
}

const isoDay = (value: string): string => (/^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : '');

/** Rows of the member export; none is skipped (the builder decides which rows it keeps, and checks them). */
export function parsePoliticianMemberRows(rows: readonly CsvRow[]): ParseResult<PoliticianMemberRecord> {
  return {
    records: rows.map((row) => ({
      personId: personIdOf(row),
      firstName: text(row, 'first_name'),
      lastName: text(row, 'last_name'),
      party: text(row, 'party'),
      days: numberOf(row, 'total_days_served_parliament'),
      serving: text(row, 'active_parliament') === 't',
      documentsTotal: numberOf(row, 'total_documents'),
      documentsLastYear: numberOf(row, 'documents_last_year'),
      lastDocument: isoDay(text(row, 'last_document_date')),
    })),
    skipped: 0,
    reasons: {},
  };
}

/** Rows of the member risk summary; none is skipped. Its `documents_last_year` is not read. */
export function parsePoliticianRiskRows(rows: readonly CsvRow[]): ParseResult<PoliticianRiskRecord> {
  return {
    records: rows.map((row) => ({
      personId: personIdOf(row),
      votes: numberOf(row, 'annual_vote_count'),
      absenceRate: numberOf(row, 'annual_absence_rate'),
      rebelRate: numberOf(row, 'annual_rebel_rate'),
      latestDate: isoDay(text(row, 'latest_violation_date')) || null,
    })),
    skipped: 0,
    reasons: {},
  };
}

// ─── The builder ──────────────────────────────────────────────────────────────

const cell = (value: number | null): number | string => value ?? '';

/**
 * The serving members as a table, in person id order, each with their risk
 * summary row when they have one. `withProfile` holds the people with a
 * member profile page.
 */
export function politicianMembersSummary(
  members: readonly PoliticianMemberRecord[],
  risk: ReadonlyMap<string, PoliticianRiskRecord>,
  withProfile: ReadonlySet<string>,
): SummaryTable {
  const rows = [...members].sort((a, b) => a.personId.localeCompare(b.personId)).map((m) => {
    const own = risk.get(m.personId);
    return [
      m.personId, `${m.firstName} ${m.lastName}`, m.party, cell(m.days), cell(m.documentsLastYear), cell(m.documentsTotal),
      m.lastDocument, cell(own?.votes ?? null), cell(own?.absenceRate ?? null), cell(own?.rebelRate ?? null),
      own ? 'yes' : 'no', withProfile.has(m.personId) ? 'yes' : 'no',
    ];
  });
  return { columns: POLITICIAN_MEMBER_COLUMNS, rows };
}

// ─── The parser of the prepared file, for the views and the profiles ──────────

/** A row of `politician-members.csv`: one serving member. */
export interface PoliticianMember {
  readonly personId: string;
  readonly name: string;
  /** The party code; `-` for a member who sits for no party. */
  readonly party: string;
  readonly days: number | null;
  readonly documentsLastYear: number | null;
  readonly documentsTotal: number | null;
  /** The member's newest document, `YYYY-MM-DD`, or empty. */
  readonly lastDocument: string;
  readonly votesLastYear: number | null;
  /** Share of the chamber's votes missed in the last year, 0–100. */
  readonly absenceRate: number | null;
  /** Share of the member's votes against the party line in the last year, 0–100. */
  readonly rebelRate: number | null;
  readonly inRiskSummary: boolean;
  /** Whether the member has a profile page. */
  readonly profile: boolean;
}

/** Rows of `politician-members.csv`, read as text so person ids keep their leading zeros; a row without an id or name is skipped. */
export function parsePoliticianMembers(rows: readonly CSVRow[]): PoliticianMember[] {
  return rows.flatMap((row) => {
    const personId = cellText(row, 'person_id');
    const name = cellText(row, 'name');
    if (!personId || !name) return [];
    return [{
      personId,
      name,
      party: cellText(row, 'party'),
      days: cellNumber(row, 'days'),
      documentsLastYear: cellNumber(row, 'documents_last_year'),
      documentsTotal: cellNumber(row, 'documents_total'),
      lastDocument: cellText(row, 'last_document'),
      votesLastYear: cellNumber(row, 'votes_last_year'),
      absenceRate: cellNumber(row, 'absence_rate'),
      rebelRate: cellNumber(row, 'rebel_rate'),
      inRiskSummary: cellText(row, 'in_risk_summary') === 'yes',
      profile: cellText(row, 'profile') === 'yes',
    }];
  });
}
