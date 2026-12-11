/**
 * @module DashboardViews/Summaries/Parties
 * @description The Parties dashboard's prepared files (US-0106 U8, US7.1).
 * `parties-performance.csv` holds one row per party and full year from the
 * party performance export: the votes held in the chamber, the votes the
 * party ended on the winning side of, its winning share
 * (`ballots_won / total_ballots`, as a percentage with four decimals), its
 * participation rate, its members' votes, its members and whether it was in
 * government that year. A party counts as in government in a year when it
 * held a minister post at any time during the year, from the government
 * roles export ({@link governmentPartiesOn}). `parties-rebels.csv` holds, per
 * party, a count row (the members, current and former, who voted against the
 * party line at least once) and the members with the most such votes, with
 * whether each has a profile page (a current member or minister, as the
 * profile index decides). The rebel counts are the voting anomaly export's
 * all-time totals; the export has no date column.
 *
 * Members who sit for no party (`-`) are left out of both files, and so is
 * the year not yet complete. The builders run at build time; the views read
 * the small files with the parsers at the end.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvSource } from '../../dashboard-framework/types.js';
import { governmentPartiesOn, type CsvRow, type GovernmentRole, type ParseResult } from '../../shared/analytics/records.js';
import type { CSVRow } from '../../shared/types.js';
import { cellNumber, cellText } from '../shared.js';
import type { SummaryTable } from './common.js';
import { PROFILE_EXPORTS, personIdOf } from './profiles.js';

/** The Parties files under `cia-data/`. */
export const PARTIES_FILES = {
  performance: 'summaries/parties-performance.csv',
  rebels: 'summaries/parties-rebels.csv',
} as const;

/** The Parties files as view sources (site-only, so no GitHub fallback). */
export const PARTIES_SOURCES = {
  performance: { path: `/cia-data/${PARTIES_FILES.performance}` },
  rebels: { path: `/cia-data/${PARTIES_FILES.rebels}` },
} as const satisfies Record<string, CsvSource>;

/** The CIA exports the builders read, relative to the CIA data directory. */
export const PARTIES_EXPORTS = {
  performance: 'party/view_riksdagen_party_longitudinal_performance_sample.csv',
  rebels: 'voting/view_riksdagen_voting_anomaly_detection_sample.csv',
  roles: PROFILE_EXPORTS.ministers,
  members: PROFILE_EXPORTS.members,
} as const;

/** The export columns the builders read; a missing one fails the build. */
export const PARTIES_EXPORT_COLUMNS = {
  performance: ['calendar_year', 'party', 'total_ballots', 'ballots_won', 'participation_rate', 'total_votes', 'active_members'],
  rebels: ['person_id', 'first_name', 'last_name', 'party', 'total_rebellions'],
  roles: ['person_id', 'party', 'role_code', 'from_date', 'to_date', 'active'],
  members: ['person_id', 'active_parliament'],
} as const;

/** How many members with the most votes against the party each party keeps for the drill-down. */
export const TOP_REBELS = 3;

/** Members who sit for no party; not a party, so left out. */
const NO_PARTY = '-';

/** One party's year in the party performance export. */
export interface PartyYear {
  readonly year: number;
  readonly party: string;
  /** Votes held in the chamber in the year. */
  readonly votesHeld: number;
  /** Of those, the votes the party ended on the winning side of. */
  readonly votesWon: number;
  /** The party's participation rate, 0–100; `null` when the export has none. */
  readonly participation: number | null;
  /** Votes cast by the party's members; `null` when the export has none. */
  readonly memberVotes: number | null;
  /** The party's members (its seats); `null` when the export has none. */
  readonly members: number | null;
}

/** A prepared party year, with its winning share and whether the party was in government. */
export interface PartyPerformance extends PartyYear {
  /** `votesWon / votesHeld`, 0–100; `null` without votes held (FR2.4). */
  readonly winningShare: number | null;
  readonly inGovernment: boolean;
}

/** One member of the voting anomaly export. */
export interface RebelMember {
  readonly personId: string;
  readonly firstName: string;
  readonly lastName: string;
  /** First and last name, as the drill-down shows it. */
  readonly name: string;
  readonly party: string;
  /** Votes against the party line, all-time. */
  readonly votesAgainst: number;
}

/** One person of the members export or the government roles export, and whether the profile index lists them. */
export interface ProfiledPerson {
  readonly personId: string;
  readonly current: boolean;
}

/** One row of `parties-rebels.csv`: a party's count, or one of its members. */
export type RebelRow =
  | { readonly kind: 'count'; readonly party: string; readonly members: number }
  | { readonly kind: 'member'; readonly party: string; readonly personId: string; readonly name: string; readonly votesAgainst: number; readonly hasProfile: boolean };

function field(row: CsvRow, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? '' : String(value).trim();
}

function numberField(row: CsvRow, key: string): number | null {
  const text = field(row, key);
  const value = Number(text);
  return text === '' || !Number.isFinite(value) ? null : value;
}

/** The records `map` makes of `rows`; a row it returns `null` for is skipped and counted. */
function parsed<T>(rows: readonly CsvRow[], map: (row: CsvRow) => T | null): ParseResult<T> {
  const records = rows.map(map).filter((record): record is T => record !== null);
  const skipped = rows.length - records.length;
  return { records, skipped, reasons: skipped > 0 ? { 'missing-field': skipped } : {} };
}

const isYear = (value: number | null): value is number => value !== null && Number.isInteger(value) && value > 0;

/** Rows of the party performance export; a row without a year, party, votes held or votes won is skipped. */
export function parsePartyPerformanceRows(rows: readonly CsvRow[]): ParseResult<PartyYear> {
  return parsed(rows, (row) => {
    const year = numberField(row, 'calendar_year');
    const party = field(row, 'party');
    const votesHeld = numberField(row, 'total_ballots');
    const votesWon = numberField(row, 'ballots_won');
    if (!isYear(year) || party === '' || votesHeld === null || votesWon === null) return null;
    return {
      year,
      party,
      votesHeld,
      votesWon,
      participation: numberField(row, 'participation_rate'),
      memberVotes: numberField(row, 'total_votes'),
      members: numberField(row, 'active_members'),
    };
  });
}

/** Rows of the voting anomaly export; a row without a person id, party or count is skipped. */
export function parseRebelRows(rows: readonly CsvRow[]): ParseResult<RebelMember> {
  return parsed(rows, (row) => {
    const personId = personIdOf(row);
    const party = field(row, 'party');
    const votesAgainst = numberField(row, 'total_rebellions');
    if (personId === '' || party === '' || votesAgainst === null) return null;
    const firstName = field(row, 'first_name');
    const lastName = field(row, 'last_name');
    const name = [firstName, lastName].filter(Boolean).join(' ');
    return { personId, firstName, lastName, name, party, votesAgainst };
  });
}

/** Rows of the members export (`active_parliament`) or the government roles export (`active`), as profiled people. */
export function parseProfiledRows(currentColumn: 'active_parliament' | 'active'): (rows: readonly CsvRow[]) => ParseResult<ProfiledPerson> {
  return (rows) => parsed(rows, (row) => {
    const personId = personIdOf(row);
    return personId === '' ? null : { personId, current: field(row, currentColumn) === 't' };
  });
}

/** The parties in government at any time during `year`: on 1 January, or on the day any role began that year. */
export function governmentPartiesIn(roles: readonly GovernmentRole[], year: number): Set<string> {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const days = new Set([first, ...roles.map((r) => r.fromDate).filter((d) => d >= first && d <= last)]);
  const parties = new Set<string>();
  for (const day of days) for (const party of governmentPartiesOn(roles, day)) parties.add(party);
  return parties;
}

/** `part` of `whole` as a percentage; `null` without a whole. */
export function shareOf(part: number, whole: number): number | null {
  return whole > 0 ? (part / whole) * 100 : null;
}

const fourDecimals = (value: number | null): number | string => (value === null ? '' : Math.round(value * 10_000) / 10_000);
const cell = (value: number | null): number | string => value ?? '';

/** Every party's full years up to `lastFullYear`, by year and party, with the winning share and the government flag. */
export function partiesPerformanceSummary(years: readonly PartyYear[], roles: readonly GovernmentRole[], lastFullYear: number): SummaryTable {
  const government = new Map<number, Set<string>>();
  const inGovernment = (year: number, party: string): boolean => {
    if (!government.has(year)) government.set(year, governmentPartiesIn(roles, year));
    return government.get(year)!.has(party);
  };
  const rows = years
    .filter((y) => y.party !== NO_PARTY && y.year <= lastFullYear)
    .sort((a, b) => a.year - b.year || a.party.localeCompare(b.party, 'sv'))
    .map((y) => [
      y.year, y.party, y.votesHeld, y.votesWon, fourDecimals(shareOf(y.votesWon, y.votesHeld)),
      cell(y.participation), cell(y.memberVotes), cell(y.members), inGovernment(y.year, y.party) ? 'yes' : 'no',
    ]);
  return { columns: ['year', 'party', 'votes_held', 'votes_won', 'winning_share', 'participation', 'member_votes', 'members', 'in_government'], rows };
}

/** The person ids the profile index lists: current members and current ministers. */
export function profiledIds(people: readonly ProfiledPerson[]): Set<string> {
  return new Set(people.filter((p) => p.current).map((p) => p.personId));
}

/** Members by votes against the party, most first; ties by last name, then first name. */
function byVotesThenName(a: RebelMember, b: RebelMember): number {
  return b.votesAgainst - a.votesAgainst
    || a.lastName.localeCompare(b.lastName, 'sv')
    || a.firstName.localeCompare(b.firstName, 'sv')
    || a.personId.localeCompare(b.personId);
}

/** Per party, the count of members with a vote against the party and the top {@link TOP_REBELS} members. */
export function partiesRebelsSummary(members: readonly RebelMember[], profiled: ReadonlySet<string>): SummaryTable {
  const byParty = new Map<string, RebelMember[]>();
  for (const member of members) {
    if (member.party === NO_PARTY || member.votesAgainst <= 0) continue;
    byParty.set(member.party, [...(byParty.get(member.party) ?? []), member]);
  }
  const rows: (string | number)[][] = [];
  for (const party of [...byParty.keys()].sort((a, b) => a.localeCompare(b, 'sv'))) {
    const list = byParty.get(party)!.sort(byVotesThenName);
    rows.push([party, 'count', '', '', list.length, '']);
    for (const m of list.slice(0, TOP_REBELS)) {
      rows.push([party, 'member', m.personId, m.name, m.votesAgainst, profiled.has(m.personId) ? 'yes' : 'no']);
    }
  }
  return { columns: ['party', 'kind', 'person_id', 'name', 'votes_against', 'has_profile'], rows };
}

// ─── Parsers of the prepared files, for the views ─────────────────────────────

/** Rows of `parties-performance.csv`; a row without a year, party or votes is skipped, an empty value stays `null`, never 0. */
export function parsePartiesPerformance(rows: readonly CSVRow[]): PartyPerformance[] {
  return rows.flatMap((row) => {
    const year = cellNumber(row, 'year');
    const party = cellText(row, 'party');
    const votesHeld = cellNumber(row, 'votes_held');
    const votesWon = cellNumber(row, 'votes_won');
    if (!isYear(year) || party === '' || votesHeld === null || votesWon === null) return [];
    return [{
      year,
      party,
      votesHeld,
      votesWon,
      winningShare: cellNumber(row, 'winning_share'),
      participation: cellNumber(row, 'participation'),
      memberVotes: cellNumber(row, 'member_votes'),
      members: cellNumber(row, 'members'),
      inGovernment: cellText(row, 'in_government') === 'yes',
    }];
  });
}

/** Rows of `parties-rebels.csv`; an unknown kind or a row without a party or count is skipped. */
export function parsePartiesRebels(rows: readonly CSVRow[]): RebelRow[] {
  return rows.flatMap((row): RebelRow[] => {
    const party = cellText(row, 'party');
    const count = cellNumber(row, 'votes_against');
    if (party === '' || count === null) return [];
    const kind = cellText(row, 'kind');
    if (kind === 'count') return [{ kind, party, members: count }];
    if (kind !== 'member') return [];
    return [{
      kind,
      party,
      personId: cellText(row, 'person_id'),
      name: cellText(row, 'name'),
      votesAgainst: count,
      hasProfile: cellText(row, 'has_profile') === 'yes',
    }];
  });
}
