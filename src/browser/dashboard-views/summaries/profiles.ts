/**
 * @module DashboardViews/Summaries/Profiles
 * @description The profile pages' prepared files (US-0106 U2, US1.5).
 * `profile-index.csv` has one row per profile page: every current member of
 * the Riksdag (`active_parliament = t` in the members export) and every
 * current minister (`active = t` in the government role export), with the
 * page path, name, party, the minister's title and ministry, since, days and
 * the one free figure: a member's attendance in the last year
 * (100 − `annual_absence_rate`, risk summary), or a minister's government
 * bills put to the Riksdag as a minister (`total_propositions`, every post
 * they have held; US-0106 U11). `profile-roles.csv` holds each member's committees, other
 * Riksdag bodies and party roles from `roles_json` (role and total days; the
 * export has no dates), and each minister's offices with their dates.
 *
 * The builder module reads the four exports with the parsers here; the page
 * generator reads the two prepared files with the parsers at the end, and
 * later units link to a profile with {@link profilePath}. Person ids are
 * opaque strings everywhere (FR6.7): they start with `0`, which the CSV
 * reader's number typing drops and {@link personIdOf} puts back, as the
 * analytics records do. A value that cannot be given is empty with a reason
 * code, never 0 (FR6.6, FR2.4).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvSource } from '../../dashboard-framework/types.js';
import type { CsvRow, ParseResult } from '../../shared/analytics/records.js';
import type { SummaryTable } from './common.js';

/** The profile files under `cia-data/`. */
export const PROFILE_FILES = {
  index: 'summaries/profile-index.csv',
  roles: 'summaries/profile-roles.csv',
} as const;

/** The profile index as a page reads it (US-0106 U12: dashboards link a member to their profile). */
export const PROFILE_SOURCES = {
  index: { path: `/cia-data/${PROFILE_FILES.index}` },
} as const satisfies Record<string, CsvSource>;

/** The CIA exports the builder reads, relative to the CIA data directory. */
export const PROFILE_EXPORTS = {
  members: 'view_riksdagen_politician_sample.csv',
  ministers: 'view_riksdagen_goverment_role_member_sample.csv',
  experience: 'view_riksdagen_politician_experience_summary_sample.csv',
  risk: 'risk/view_politician_risk_summary_sample.csv',
} as const;

/** The export columns the builder reads; a missing one fails the build. */
export const PROFILE_EXPORT_COLUMNS = {
  members: ['person_id', 'first_name', 'last_name', 'party', 'total_days_served_parliament', 'active_parliament'],
  ministers: [
    'person_id', 'first_name', 'last_name', 'party', 'role_code', 'detail', 'from_date', 'to_date', 'total_days_served', 'active',
    'total_propositions',
  ],
  experience: ['person_id', 'roles_json'],
  risk: ['person_id', 'latest_violation_date', 'annual_absence_rate'],
} as const;

/** The two kinds of profile page. */
export type ProfileKind = 'member' | 'minister';

export const PROFILE_KINDS: readonly ProfileKind[] = ['member', 'minister'];

/** The party codes a profile may carry; `-` is a member who sits for no party. */
export const PARTY_CODES: readonly string[] = ['S', 'M', 'SD', 'C', 'V', 'KD', 'L', 'MP', '-'];

/** The party code of a member who sits for no party (an independent). */
export const INDEPENDENT_PARTY = '-';

/** The `roles_json` types listed on a member's profile, in page order: committees, other Riksdag bodies, party roles. */
export const MEMBER_ROLE_TYPES: readonly string[] = ['uppdrag', 'Riksdagsorgan', 'partiuppdrag'];

/** The role type of a minister's office in `profile-roles.csv`. */
export const MINISTER_ROLE_TYPE = 'government';

/** Why a free figure has no value. */
export const PROFILE_REASONS = {
  /** The member is not in the risk summary, which holds attendance in the last year. */
  notInRiskSummary: 'not-in-risk-summary',
  /** The member is in the risk summary without an absence rate. */
  noAbsenceRate: 'no-absence-rate',
  /** The government role file has no bill count (`total_propositions`) for the minister (US-0106 U11). */
  noBillCount: 'no-bill-count',
} as const;

const PERSON_ID = /^0\d+$/;

/** Whether `id` is a person id: digits, starting with `0`. */
export function isPersonId(id: string): boolean {
  return PERSON_ID.test(id);
}

/**
 * The text key segment of a Swedish title, ministry or role word: its words
 * without accents, in camelCase (`Gymnasie-, högskole- och forskningsminister`
 * → `gymnasieHogskoleOchForskningsminister`, `EU-minister` → `euMinister`).
 */
export function textKeyOf(swedish: string): string {
  const words = swedish.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return words.map((word, index) => (index === 0 ? word : `${word[0]!.toUpperCase()}${word.slice(1)}`)).join('');
}

/** The Committees view's name key segment of a committee code (`FiU` → `fiu`, `FöU` → `fou`). */
export function committeeKeyOf(code: string): string {
  return code.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** The site path of a profile page, relative to the site root; throws naming an id that is not a person id. */
export function profilePath(kind: ProfileKind, personId: string): string {
  if (!isPersonId(personId)) throw new Error(`"${personId}" is not a person id (digits starting with 0)`);
  return `profiles/${kind === 'member' ? 'members' : 'ministers'}/${personId}.html`;
}

// ─── The exports' records ─────────────────────────────────────────────────────

/** One row of the members export. */
export interface ProfileMemberRecord {
  readonly personId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly party: string;
  readonly daysInRiksdag: number | null;
  /** `active_parliament = t`: a current member. */
  readonly current: boolean;
}

/** One row of the government role export: one office of one person. */
export interface ProfileGovernmentRoleRecord {
  readonly personId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly party: string;
  readonly title: string;
  readonly ministry: string;
  readonly from: string;
  readonly to: string;
  readonly days: number | null;
  /** `active = t`: the office held now. */
  readonly current: boolean;
  /** Government bills put to the Riksdag as a minister, in every office (`total_propositions`; US-0106 U11). */
  readonly bills: number | null;
}

/** One role in a member's `roles_json`: its type, role, organisation code and total days (no dates). */
export interface PersonRole {
  readonly type: string;
  readonly role: string;
  readonly org: string;
  readonly days: number | null;
}

/** One row of the experience export; `roles` is `null` when `roles_json` cannot be read. */
export interface ProfileExperienceRecord {
  readonly personId: string;
  readonly roles: readonly PersonRole[] | null;
}

/** One row of the risk summary. */
export interface ProfileRiskRecord {
  readonly personId: string;
  readonly absenceRate: number | null;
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

/**
 * A person id as text. Every id in the CIA exports starts with a single `0`,
 * which the CSV reader drops when it types the id as a number; this puts it
 * back. Ids differ in length, so padding would be wrong.
 */
export function personIdOf(row: CsvRow, key = 'person_id'): string {
  const value = row[key];
  if (typeof value === 'number') return Number.isSafeInteger(value) && value > 0 ? `0${value}` : '';
  return text(row, key);
}

const isTrue = (row: CsvRow, key: string): boolean => text(row, key) === 't';
const isoDay = (value: string): string => (/^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : '');

/** Every row as a record (none is skipped: the builder decides which rows it can use). */
function all<T>(rows: readonly CsvRow[], map: (row: CsvRow) => T): ParseResult<T> {
  return { records: rows.map(map), skipped: 0, reasons: {} };
}

/** Rows of the members export. */
export function parseProfileMemberRows(rows: readonly CsvRow[]): ParseResult<ProfileMemberRecord> {
  return all(rows, (row) => ({
    personId: personIdOf(row),
    firstName: text(row, 'first_name'),
    lastName: text(row, 'last_name'),
    party: text(row, 'party'),
    daysInRiksdag: numberOf(row, 'total_days_served_parliament'),
    current: isTrue(row, 'active_parliament'),
  }));
}

/** Rows of the government role export. */
export function parseProfileGovernmentRoleRows(rows: readonly CsvRow[]): ParseResult<ProfileGovernmentRoleRecord> {
  return all(rows, (row) => ({
    personId: personIdOf(row),
    firstName: text(row, 'first_name'),
    lastName: text(row, 'last_name'),
    party: text(row, 'party'),
    title: text(row, 'role_code'),
    ministry: text(row, 'detail'),
    from: isoDay(text(row, 'from_date')),
    to: isoDay(text(row, 'to_date')),
    days: numberOf(row, 'total_days_served'),
    current: isTrue(row, 'active'),
    bills: numberOf(row, 'total_propositions'),
  }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** The roles in a `roles_json` cell; `null` when it is not a JSON list. */
export function parseRolesJson(cell: string): PersonRole[] | null {
  if (cell === '') return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(cell);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  return parsed.filter(isRecord).map((role) => {
    const days = typeof role.days === 'number' && Number.isFinite(role.days) ? role.days : null;
    return { type: String(role.type ?? '').trim(), role: String(role.role ?? '').trim(), org: String(role.org ?? '').trim(), days };
  });
}

/** Rows of the experience export. */
export function parseProfileExperienceRows(rows: readonly CsvRow[]): ParseResult<ProfileExperienceRecord> {
  return all(rows, (row) => ({ personId: personIdOf(row), roles: parseRolesJson(text(row, 'roles_json')) }));
}

/** Rows of the risk summary. */
export function parseProfileRiskRows(rows: readonly CsvRow[]): ParseResult<ProfileRiskRecord> {
  return all(rows, (row) => ({
    personId: personIdOf(row),
    absenceRate: numberOf(row, 'annual_absence_rate'),
    latestDate: isoDay(text(row, 'latest_violation_date')) || null,
  }));
}

// ─── The prepared files ───────────────────────────────────────────────────────

/** One profile page in `profile-index.csv`. */
export interface ProfileIndexRow {
  readonly kind: ProfileKind;
  readonly personId: string;
  readonly path: string;
  readonly name: string;
  readonly party: string;
  /** A minister's title (`Finansminister`); empty for a member. */
  readonly roleCode: string;
  /** A minister's ministry (`Finansdepartementet`); empty for a member. */
  readonly ministryCode: string;
  /** A minister's first day in the current office; empty for a member (the data has no start date). */
  readonly since: string;
  /** Days in the Riksdag (member) or in the current office (minister). */
  readonly days: number | null;
  readonly freeValue: number | null;
  /** A reason code from {@link PROFILE_REASONS} when the free figure has no value. */
  readonly freeReason: string;
  /** The free figure's data date. */
  readonly freeAsOf: string;
}

/** One role or office in `profile-roles.csv`. */
export interface ProfileRoleRow {
  readonly kind: ProfileKind;
  readonly personId: string;
  readonly roleType: string;
  readonly role: string;
  readonly orgCode: string;
  readonly from: string;
  /** Empty for the office held now. */
  readonly to: string;
  readonly days: number | null;
}

export const PROFILE_INDEX_COLUMNS = [
  'kind', 'person_id', 'path', 'name', 'party', 'role_code', 'ministry_code', 'since', 'days', 'free_value', 'free_reason', 'free_as_of',
] as const;

export const PROFILE_ROLES_COLUMNS = ['kind', 'person_id', 'role_type', 'role', 'org_code', 'from', 'to', 'days'] as const;

const cell = (value: number | null): number | string => value ?? '';

/** The index rows as a table, in the given order. */
export function profileIndexSummary(rows: readonly ProfileIndexRow[]): SummaryTable {
  return {
    columns: PROFILE_INDEX_COLUMNS,
    rows: rows.map((r) => [
      r.kind, r.personId, r.path, r.name, r.party, r.roleCode, r.ministryCode, r.since, cell(r.days), cell(r.freeValue), r.freeReason, r.freeAsOf,
    ]),
  };
}

/** The role rows as a table, in the given order. */
export function profileRolesSummary(rows: readonly ProfileRoleRow[]): SummaryTable {
  return {
    columns: PROFILE_ROLES_COLUMNS,
    rows: rows.map((r) => [r.kind, r.personId, r.roleType, r.role, r.orgCode, r.from, r.to, cell(r.days)]),
  };
}

/** A row of a prepared file read as text (no number typing, so ids keep their zeros). */
export type TextRow = Readonly<Record<string, string | undefined>>;

const field = (row: TextRow, key: string): string => (row[key] ?? '').trim();

function prepared(row: TextRow, key: string): number | null {
  const value = field(row, key);
  const parsed = Number(value);
  return value === '' || !Number.isFinite(parsed) ? null : parsed;
}

function kindOf(value: string): ProfileKind | null {
  return value === 'member' || value === 'minister' ? value : null;
}

/** A prepared file's record, or why it cannot be used. */
export type PreparedRecord<T> = { readonly ok: true; readonly row: T } | { readonly ok: false; readonly personId: string; readonly problem: string };

/** One row of `profile-index.csv`, or why it cannot be used (unknown kind, bad id, missing name). */
export function readProfileIndexRow(row: TextRow): PreparedRecord<ProfileIndexRow> {
  const personId = field(row, 'person_id');
  const kind = kindOf(field(row, 'kind'));
  if (!kind) return { ok: false, personId, problem: `unknown kind "${field(row, 'kind')}"` };
  if (!isPersonId(personId)) return { ok: false, personId, problem: 'not a person id' };
  const name = field(row, 'name');
  if (name === '') return { ok: false, personId, problem: 'missing name' };
  return {
    ok: true,
    row: {
      kind, personId, path: profilePath(kind, personId), name, party: field(row, 'party'), roleCode: field(row, 'role_code'),
      ministryCode: field(row, 'ministry_code'), since: field(row, 'since'), days: prepared(row, 'days'),
      freeValue: prepared(row, 'free_value'), freeReason: field(row, 'free_reason'), freeAsOf: field(row, 'free_as_of'),
    },
  };
}

/** One row of `profile-roles.csv`, or why it cannot be used. */
export function readProfileRoleRow(row: TextRow): PreparedRecord<ProfileRoleRow> {
  const personId = field(row, 'person_id');
  const kind = kindOf(field(row, 'kind'));
  if (!kind) return { ok: false, personId, problem: `unknown kind "${field(row, 'kind')}"` };
  if (!isPersonId(personId)) return { ok: false, personId, problem: 'not a person id' };
  return {
    ok: true,
    row: {
      kind, personId, roleType: field(row, 'role_type'), role: field(row, 'role'), orgCode: field(row, 'org_code'),
      from: field(row, 'from'), to: field(row, 'to'), days: prepared(row, 'days'),
    },
  };
}
