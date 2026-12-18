/**
 * @module DashboardViews/Summaries/Risk
 * @description The Risk dashboard's prepared file (US-0106 U17, US16.1,
 * AC16.1.3), built by the prebuild and read back by the Risk views.
 *
 * `risk-members.csv` holds one row per member in the member risk summary
 * (`risk/view_politician_risk_summary_sample.csv`), serving members and
 * substitutes alike: person id (text, leading zero kept), name, party,
 * whether the member is serving (`status` is `Tjänstgörande
 * riksdagsledamot`), the export's risk score (`risk_score`, 0–100) and level
 * (`risk_level`, used as it is: LOW, MEDIUM or HIGH), the warnings of the five
 * kinds the export names (`absenteeism_violations`, `effectiveness_violations`,
 * `discipline_violations`, `productivity_violations`,
 * `collaboration_violations`), all warnings (`total_violations`, which can be
 * more than the five kinds add up to), and whether the member has a profile
 * page.
 *
 * The builder module reads the export with the parsers here and checks the
 * records; the views read the small prepared file with
 * {@link parseScoredMembers}. A value that cannot be given is empty, never 0
 * (FR2.4).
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

/** The Risk file under `cia-data/`. */
export const RISK_FILES = {
  members: 'summaries/risk-members.csv',
} as const;

/** The Risk file as a view source (site-only, so no GitHub fallback). */
export const RISK_SOURCES = {
  members: { path: `/cia-data/${RISK_FILES.members}` },
} as const satisfies Record<string, CsvSource>;

/** The CIA exports the builder reads, relative to the CIA data directory. */
export const RISK_EXPORTS = {
  risk: PROFILE_EXPORTS.risk,
  /** The member export, for the profile index rule: a person serving now (`active_parliament = t`) has a profile page. */
  members: PROFILE_EXPORTS.members,
} as const;

/** The kinds of warning the export names, in the order the views list them. */
export const RISK_KINDS = ['absence', 'effectiveness', 'discipline', 'productivity', 'collaboration'] as const;
export type RiskKind = (typeof RISK_KINDS)[number];

/** The export column of each kind of warning. */
export const RISK_KIND_COLUMNS: Readonly<Record<RiskKind, string>> = {
  absence: 'absenteeism_violations',
  effectiveness: 'effectiveness_violations',
  discipline: 'discipline_violations',
  productivity: 'productivity_violations',
  collaboration: 'collaboration_violations',
};

/** The export's risk levels, lowest first. */
export const RISK_LEVELS = ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

/** The level the views show only when a member has it; the export gave it first on 2026-12-18, to one member. */
export const OPTIONAL_RISK_LEVEL: RiskLevel = 'MINIMAL';

/** The levels to show for these members: every level, without {@link OPTIONAL_RISK_LEVEL} when none of them has it. */
export function levelsShown(levels: readonly string[]): readonly RiskLevel[] {
  return levels.includes(OPTIONAL_RISK_LEVEL) ? RISK_LEVELS : RISK_LEVELS.filter((level) => level !== OPTIONAL_RISK_LEVEL);
}

/** The `status` of a serving member of the Riksdag; substitutes have another. */
export const SERVING_STATUS = 'Tjänstgörande riksdagsledamot';

/** The export columns the builder reads; a missing one fails the build. */
export const RISK_EXPORT_COLUMNS = {
  risk: [
    'person_id', 'first_name', 'last_name', 'party', 'status', 'latest_violation_date', 'total_violations',
    ...RISK_KINDS.map((kind) => RISK_KIND_COLUMNS[kind]), 'risk_score', 'risk_level',
  ],
  members: ['person_id', 'active_parliament'],
} as const;

/** The prepared file's columns, in order. */
export const RISK_MEMBER_COLUMNS = [
  'person_id', 'name', 'party', 'serving', 'score', 'level', ...RISK_KINDS, 'total', 'profile',
] as const;

/** Whether `level` is one of the export's risk levels. */
export function isRiskLevel(level: string): level is RiskLevel {
  return (RISK_LEVELS as readonly string[]).includes(level);
}

// ─── The exports' records ─────────────────────────────────────────────────────

/** Warnings of each named kind; `null` where the export has no number. */
export type KindCounts = Readonly<Record<RiskKind, number | null>>;

/** One row of the member risk summary. */
export interface RiskRecord {
  readonly personId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly party: string;
  /** `status` is {@link SERVING_STATUS}. */
  readonly serving: boolean;
  readonly score: number | null;
  /** The export's `risk_level`, as it is. */
  readonly level: string;
  /** The score cell as it is, to name it when it cannot be used. */
  readonly scoreText: string;
  readonly warnings: KindCounts;
  readonly total: number | null;
  /** The member's newest warning, `YYYY-MM-DD`, or `null`. */
  readonly latestDate: string | null;
}

/** One row of the member export, as far as the profile index rule reads it. */
export interface RiskMemberExportRecord {
  readonly personId: string;
  readonly current: boolean;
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

/** The warnings of each kind, `read` giving the count of one kind. */
function kindCounts(read: (kind: RiskKind) => number | null): KindCounts {
  return Object.fromEntries(RISK_KINDS.map((kind) => [kind, read(kind)])) as Record<RiskKind, number | null>;
}

/** Rows of the member risk summary; none is skipped (the builder checks them). */
export function parseRiskRows(rows: readonly CsvRow[]): ParseResult<RiskRecord> {
  return {
    records: rows.map((row) => ({
      personId: personIdOf(row),
      firstName: text(row, 'first_name'),
      lastName: text(row, 'last_name'),
      party: text(row, 'party'),
      serving: text(row, 'status') === SERVING_STATUS,
      score: numberOf(row, 'risk_score'),
      scoreText: text(row, 'risk_score'),
      level: text(row, 'risk_level'),
      warnings: kindCounts((kind) => numberOf(row, RISK_KIND_COLUMNS[kind])),
      total: numberOf(row, 'total_violations'),
      latestDate: isoDay(text(row, 'latest_violation_date')) || null,
    })),
    skipped: 0,
    reasons: {},
  };
}

/** Rows of the member export: the person id and whether they serve now. */
export function parseRiskMemberExportRows(rows: readonly CsvRow[]): ParseResult<RiskMemberExportRecord> {
  return {
    records: rows.map((row) => ({ personId: personIdOf(row), current: text(row, 'active_parliament') === 't' })),
    skipped: 0,
    reasons: {},
  };
}

// ─── The builder ──────────────────────────────────────────────────────────────

const cell = (value: number | null): number | string => value ?? '';
const yesNo = (value: boolean): string => (value ? 'yes' : 'no');

/**
 * Every member in the risk summary as a table, in person id order.
 * `withProfile` holds the people with a member profile page.
 */
export function riskMembersSummary(records: readonly RiskRecord[], withProfile: ReadonlySet<string>): SummaryTable {
  const rows = [...records].sort((a, b) => a.personId.localeCompare(b.personId)).map((r) => [
    r.personId, `${r.firstName} ${r.lastName}`.trim(), r.party, yesNo(r.serving), cell(r.score), r.level,
    ...RISK_KINDS.map((kind) => cell(r.warnings[kind])), cell(r.total), yesNo(withProfile.has(r.personId)),
  ]);
  return { columns: RISK_MEMBER_COLUMNS, rows };
}

// ─── The parser of the prepared file, for the views ───────────────────────────

/** A row of `risk-members.csv`: one member in the risk summary. */
export interface ScoredMember {
  readonly personId: string;
  readonly name: string;
  /** The party code; `-` for a member who sits for no party. */
  readonly party: string;
  /** A serving member of the Riksdag; otherwise a substitute. */
  readonly serving: boolean;
  /** The risk score, 0–100. */
  readonly score: number;
  readonly level: RiskLevel;
  readonly warnings: KindCounts;
  /** All warnings, named kinds or not. */
  readonly total: number | null;
  /** Whether the member has a profile page. */
  readonly profile: boolean;
}

/**
 * Rows of `risk-members.csv`, read as text so person ids keep their leading
 * zeros; a row without an id, a score or a known level is skipped.
 */
export function parseScoredMembers(rows: readonly CSVRow[]): ScoredMember[] {
  return rows.flatMap((row) => {
    const personId = cellText(row, 'person_id');
    const score = cellNumber(row, 'score');
    const level = cellText(row, 'level');
    if (!personId || score === null || !isRiskLevel(level)) return [];
    return [{
      personId,
      name: cellText(row, 'name'),
      party: cellText(row, 'party'),
      serving: cellText(row, 'serving') === 'yes',
      score,
      level,
      warnings: kindCounts((kind) => cellNumber(row, kind)),
      total: cellNumber(row, 'total'),
      profile: cellText(row, 'profile') === 'yes',
    }];
  });
}
