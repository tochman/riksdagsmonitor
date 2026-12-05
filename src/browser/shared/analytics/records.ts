/**
 * @module Shared/Analytics/Records
 * @description Typed records for the CIA exports the analytics use, and their row parsers. Each parser
 * takes rows from the existing `parseCSV`, maps valid rows to records, and skips malformed rows with a
 * counted reason instead of throwing. Also the government-party lookup for a date.
 */
import { toIsoDate } from './periods.js';

/**
 * A header-keyed CSV row as produced by `parseCSV` (`src/browser/cia/csv-utils.ts`).
 * Declared structurally so this module does not depend on the `cia` layer.
 */
export type CsvRow = Readonly<Record<string, string | number | null | undefined>>;

/** Why a row was skipped. */
export type SkipReason = 'missing-id' | 'non-numeric' | 'invalid-date' | 'missing-field' | 'not-a-committee';

/** Parsed records plus the rows that were skipped and why. */
export interface ParseResult<T> {
  records: T[];
  skipped: number;
  reasons: Partial<Record<SkipReason, number>>;
}

/** One party's votes in one vote (`view_riksdagen_committee_ballot_decision_party_summary.csv`). */
export interface BallotPartyRecord {
  /** `ballotId:concern`, or `ballotId` when the row has no concern. One ballot can hold two votes. */
  voteId: string;
  ballotId: string;
  concern: string;
  party: string;
  rm: string;
  title: string;
  committeeReport: string;
  voteDate: string;
  yesVotes: number;
  noVotes: number;
  partyYesVotes: number;
  partyNoVotes: number;
  /** The party's abstentions (`party_abstain_votes`); 0 when an older export lacks the column. */
  partyAbstainVotes: number;
  partyAbsentVotes: number;
  partyTotalVotes: number;
}

/** A government role (`view_riksdagen_goverment_role_member_sample.csv`). */
export interface GovernmentRole {
  personId: string;
  party: string;
  roleCode: string;
  fromDate: string;
  toDate: string | null;
}

/** One member's voting behaviour in one period (`politician/view_politician_behavioral_trends_sample.csv`). */
export interface MemberBehaviour {
  personId: string;
  periodStart: string;
  periodEnd: string;
  totalBallots: number;
  avgAbsenceRate: number;
}

/** Documents a committee received in a year (`committee/distribution_annual_committee_documents.csv`). */
export interface AnnualCommitteeDocuments {
  year: number;
  committee: string;
  docCount: number;
}

/** One row of a committee report decision (`view_riksdagen_committee_decisions.csv`). */
export interface CommitteeDecision {
  documentId: string;
  committeeReport: string;
  rm: string;
  committee: string;
  title: string;
  publicDate: string;
}

/** A member of the Riksdag (`view_riksdagen_politician_sample.csv`). */
export interface Politician {
  personId: string;
  firstName: string;
  lastName: string;
  party: string;
  active: boolean;
  lastAssignmentDate: string | null;
}

/** Standing committees and the joint committees that appear in the CIA data, as upper-case codes. */
export const COMMITTEE_CODES: ReadonlySet<string> = new Set([
  'AU', 'CU', 'FIU', 'FÖU', 'JUU', 'KRU', 'KU', 'LU', 'MJU', 'NU', 'SFU', 'SKU', 'SOU', 'TU', 'UBU', 'UU',
  'UFÖU', 'USOU', 'UMJU', 'JUSOU', 'KUU', 'CKRU',
]);

export function normaliseCommittee(code: string): string {
  return code.trim().toLocaleUpperCase('sv');
}

function text(row: CsvRow, key: string): string {
  const value = row[key];
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function num(row: CsvRow, key: string): number | null {
  const value = row[key];
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * A Riksdag person id (intressent_id). Every id in the CIA exports starts with a single `0`, which
 * `parseCSV`'s dynamic typing drops when it turns the id into a number; this puts it back, so ids join
 * across files and link to the Riksdag's own pages. Ids vary in length, so padding would be wrong.
 */
function personIdText(row: CsvRow, key: string): string {
  const value = row[key];
  if (typeof value === 'number') return Number.isSafeInteger(value) && value > 0 ? `0${value}` : '';
  return text(row, key);
}

/** A mapped record, or the reason its row was skipped. Records are always objects. */
type RowResult<T extends object> = T | SkipReason;

function isSkipped<T extends object>(mapped: RowResult<T>): mapped is SkipReason {
  return typeof mapped === 'string';
}

function parseRows<T extends object>(rows: readonly CsvRow[], mapRow: (row: CsvRow) => RowResult<T>): ParseResult<T> {
  const result: ParseResult<T> = { records: [], skipped: 0, reasons: {} };
  for (const row of rows) {
    const mapped = mapRow(row);
    if (isSkipped(mapped)) {
      result.skipped++;
      result.reasons[mapped] = (result.reasons[mapped] ?? 0) + 1;
    } else {
      result.records.push(mapped);
    }
  }
  return result;
}

function nums(row: CsvRow, keys: readonly string[]): number[] | null {
  const values = keys.map(key => num(row, key));
  return values.every((v): v is number => v !== null) ? values : null;
}

const BALLOT_NUMBER_KEYS = [
  'yes_votes', 'no_votes', 'party_yes_votes', 'party_no_votes', 'party_absent_votes', 'party_total_votes',
] as const;

/**
 * A count column that older exports may not have: a missing or empty value is 0, anything else must
 * be a number (`null` means the row is malformed).
 */
function optionalCount(row: CsvRow, key: string): number | null {
  const value = row[key];
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return 0;
  return num(row, key);
}

export function parseBallotPartyRows(rows: readonly CsvRow[]): ParseResult<BallotPartyRecord> {
  return parseRows(rows, (row): RowResult<BallotPartyRecord> => {
    const ballotId = text(row, 'ballot_id');
    if (!ballotId) return 'missing-id';
    const counts = nums(row, BALLOT_NUMBER_KEYS);
    const partyAbstainVotes = optionalCount(row, 'party_abstain_votes');
    if (!counts || partyAbstainVotes === null) return 'non-numeric';
    const voteDate = toIsoDate(text(row, 'vote_date'));
    if (!voteDate) return 'invalid-date';
    const party = text(row, 'embedded_id_party');
    if (!party) return 'missing-field';
    const concern = text(row, 'embedded_id_concern');
    const [yesVotes, noVotes, partyYesVotes, partyNoVotes, partyAbsentVotes, partyTotalVotes] = counts;
    return {
      voteId: concern ? `${ballotId}:${concern}` : ballotId,
      ballotId,
      concern,
      party,
      rm: text(row, 'rm'),
      title: text(row, 'title'),
      committeeReport: text(row, 'committee_report'),
      voteDate,
      yesVotes,
      noVotes,
      partyYesVotes,
      partyNoVotes,
      partyAbstainVotes,
      partyAbsentVotes,
      partyTotalVotes,
    };
  });
}

/**
 * The party rows of each vote, keyed by vote id, then by party. A row repeated for the same party and
 * vote is kept once (the first), so duplicated export rows never count twice.
 */
export function groupPartyRowsByVote(rows: readonly BallotPartyRecord[]): Map<string, Map<string, BallotPartyRecord>> {
  const votes = new Map<string, Map<string, BallotPartyRecord>>();
  for (const row of rows) {
    let parties = votes.get(row.voteId);
    if (!parties) {
      parties = new Map();
      votes.set(row.voteId, parties);
    }
    if (!parties.has(row.party)) parties.set(row.party, row);
  }
  return votes;
}

export function parseGovernmentRoles(rows: readonly CsvRow[]): ParseResult<GovernmentRole> {
  return parseRows(rows, (row): RowResult<GovernmentRole> => {
    const party = text(row, 'party');
    const roleCode = text(row, 'role_code');
    if (!party || !roleCode) return 'missing-field';
    const fromDate = toIsoDate(text(row, 'from_date'));
    const rawTo = text(row, 'to_date');
    const toDate = rawTo ? toIsoDate(rawTo) : null;
    if (!fromDate || (rawTo && !toDate)) return 'invalid-date';
    return { personId: personIdText(row, 'person_id'), party, roleCode, fromDate, toDate };
  });
}

/**
 * Minister titles in the CIA export: `Statsminister`, `Vice statsminister` and the many named ministers
 * (`Finansminister`, `Minister för civilt försvar`, and a title truncated to `…ministe`). Matches none of
 * the non-minister roles such as `Statssekreterare`.
 */
const MINISTER_TITLE = /minist/i;

/** True for a role that makes its holder a member of the government. */
export function isMinisterRole(roleCode: string): boolean {
  return roleCode === 'Statsråd' || MINISTER_TITLE.test(roleCode);
}

/** The parties holding at least one minister role on the date (both role ends inclusive). */
export function governmentPartiesOn(roles: readonly GovernmentRole[], isoDate: string): Set<string> {
  const parties = new Set<string>();
  for (const role of roles) {
    if (!isMinisterRole(role.roleCode)) continue;
    if (role.fromDate > isoDate) continue;
    if (role.toDate !== null && role.toDate < isoDate) continue;
    parties.add(role.party);
  }
  return parties;
}

export function parseMemberBehaviour(rows: readonly CsvRow[]): ParseResult<MemberBehaviour> {
  return parseRows(rows, (row): RowResult<MemberBehaviour> => {
    const personId = personIdText(row, 'person_id');
    if (!personId) return 'missing-id';
    const periodStart = toIsoDate(text(row, 'period_start'));
    const periodEnd = toIsoDate(text(row, 'period_end'));
    if (!periodStart || !periodEnd) return 'invalid-date';
    const counts = nums(row, ['total_ballots', 'avg_absence_rate']);
    if (!counts) return 'non-numeric';
    return { personId, periodStart, periodEnd, totalBallots: counts[0], avgAbsenceRate: counts[1] };
  });
}

export function parseAnnualCommitteeDocuments(rows: readonly CsvRow[]): ParseResult<AnnualCommitteeDocuments> {
  return parseRows(rows, (row): RowResult<AnnualCommitteeDocuments> => {
    const committee = normaliseCommittee(text(row, 'committee'));
    if (!COMMITTEE_CODES.has(committee)) return 'not-a-committee';
    const counts = nums(row, ['year', 'doc_count']);
    if (!counts) return 'non-numeric';
    return { year: counts[0], committee, docCount: counts[1] };
  });
}

export function parseCommitteeDecisions(rows: readonly CsvRow[]): ParseResult<CommitteeDecision> {
  return parseRows(rows, (row): RowResult<CommitteeDecision> => {
    const committeeReport = text(row, 'committee_report');
    const rm = text(row, 'rm');
    if (!committeeReport || !rm) return 'missing-id';
    const committee = normaliseCommittee(text(row, 'org'));
    if (!COMMITTEE_CODES.has(committee)) return 'not-a-committee';
    const publicDate = toIsoDate(text(row, 'public_date'));
    if (!publicDate) return 'invalid-date';
    return {
      documentId: text(row, 'embedded_id_id'),
      committeeReport,
      rm,
      committee,
      title: text(row, 'title'),
      publicDate,
    };
  });
}

export function parsePoliticians(rows: readonly CsvRow[]): ParseResult<Politician> {
  return parseRows(rows, (row): RowResult<Politician> => {
    const personId = personIdText(row, 'person_id');
    if (!personId) return 'missing-id';
    const firstName = text(row, 'first_name');
    const lastName = text(row, 'last_name');
    if (!firstName && !lastName) return 'missing-field';
    return {
      personId,
      firstName,
      lastName,
      party: text(row, 'party'),
      active: text(row, 'active') === 't',
      lastAssignmentDate: toIsoDate(text(row, 'last_assignment_date')),
    };
  });
}
