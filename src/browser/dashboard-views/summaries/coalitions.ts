/**
 * @module DashboardViews/Summaries/Coalitions
 * @description The Coalitions dashboard's prepared files (US-0106 U9,
 * US8.1), built by the prebuild and read back by the views.
 *
 * - `coalitions-pairs.csv` holds every real pair of parties from the pairs
 *   export with its shared votes, the votes where both voted the same way
 *   and the share worked out from those counts
 *   (`aligned_votes / shared_votes`, a percentage with four decimals), never
 *   the export's rounded `alignment_rate`. Pairs with "no party" (`-`) are
 *   left out. The export adds up all years and has no date column.
 * - `coalitions-splits.csv` holds, for one session, each pair's votes where
 *   both parties took a side, how many of them they agreed in, and every
 *   vote where they took opposite sides, newest first; and each pair's
 *   newest split anywhere in the records. The session is chosen by the Close
 *   votes rule: the newest with at least {@link FULL_RECORDS_VOTES} votes
 *   (2013/14 in the export), otherwise the one with the most votes.
 * - `coalitions-blocs.csv` holds, per session with full records (without
 *   any, the chosen session), the average agreement between each pair of
 *   government parties, and between each pair of opposition parties: pooled
 *   pair comparisons, so `votes` counts comparisons, `agreed` those where
 *   the two parties took the same side, and `share` is `agreed / votes`.
 *
 * A party's side in a vote is its yes-or-no majority (the Government
 * alignment rule, {@link majority}); a party split evenly takes no side. The
 * government on a vote's date is every party with a minister that day
 * ({@link governmentPartiesOn}); the opposition is every other party with a
 * side. In a vote, every pair of a bloc's parties that both took a side is
 * one comparison; a bloc with fewer than two such parties in a whole session
 * (a one-party government) has no row.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { majority } from '../../shared/analytics/alignment.js';
import { periodOfVote } from '../../shared/analytics/periods.js';
import {
  governmentPartiesOn,
  groupPartyRowsByVote,
  type BallotPartyRecord,
  type CsvRow,
  type GovernmentRole,
  type ParseResult,
} from '../../shared/analytics/records.js';
import type { CsvSource } from '../../dashboard-framework/types.js';
import type { CSVRow } from '../../shared/types.js';
import { NO_PARTY } from '../existing/common.js';
import { cellNumber, cellText } from '../shared.js';
import { FULL_RECORDS_VOTES } from './close-votes.js';
import type { SummaryTable } from './common.js';
import { PROFILE_EXPORTS } from './profiles.js';

/** The Coalitions files under `cia-data/`. */
export const COALITIONS_FILES = {
  pairs: 'summaries/coalitions-pairs.csv',
  splits: 'summaries/coalitions-splits.csv',
  blocs: 'summaries/coalitions-blocs.csv',
} as const;

/** The Coalitions files as view sources (site-only, so no GitHub fallback). */
export const COALITIONS_SOURCES = {
  pairs: { path: `/cia-data/${COALITIONS_FILES.pairs}` },
  splits: { path: `/cia-data/${COALITIONS_FILES.splits}` },
  blocs: { path: `/cia-data/${COALITIONS_FILES.blocs}` },
} as const satisfies Record<string, CsvSource>;

/** The CIA exports the builders read, relative to the CIA data directory. */
export const COALITIONS_EXPORTS = {
  pairs: 'party/distribution_coalition_alignment.csv',
  ballots: 'view_riksdagen_committee_ballot_decision_party_summary.csv',
  roles: PROFILE_EXPORTS.ministers,
} as const;

/** The export columns the builders read; a missing one fails the build. */
export const COALITIONS_EXPORT_COLUMNS = {
  pairs: ['party1', 'party2', 'shared_votes', 'aligned_votes'],
  ballots: [
    'ballot_id', 'embedded_id_concern', 'embedded_id_party', 'rm', 'vote_date', 'title', 'committee_report',
    'yes_votes', 'no_votes', 'party_yes_votes', 'party_no_votes', 'party_absent_votes', 'party_total_votes',
  ],
  roles: ['party', 'role_code', 'from_date', 'to_date'],
} as const;

/** A side a party took in a vote. */
export type VoteSide = 'yes' | 'no';

/** One pair of the pairs export, its two parties in code order. */
export interface PartyPair {
  readonly party1: string;
  readonly party2: string;
  /** Votes where both parties voted, all years. */
  readonly shared: number;
  /** Of those, the votes where both voted the same way. */
  readonly agreed: number;
}

/** A prepared pair, with its share. */
export interface PairAgreement extends PartyPair {
  /** `agreed / shared`, 0–100; `null` without shared votes (FR2.4). */
  readonly share: number | null;
}

/** One vote where a pair took opposite sides. */
export interface PairSplit {
  readonly party1: string;
  readonly party2: string;
  readonly session: string;
  /** The Riksdag's id of the vote (`ballot_id`), which the vote's page on data.riksdagen.se is named by. */
  readonly voteId: string;
  readonly voteDate: string;
  readonly report: string;
  readonly title: string;
  readonly side1: VoteSide;
  readonly side2: VoteSide;
}

/** One row of `coalitions-splits.csv`. */
export type SplitRow =
  | { readonly kind: 'session'; readonly session: string; readonly votes: number; readonly newestVote: string }
  | { readonly kind: 'pair'; readonly party1: string; readonly party2: string; readonly session: string; readonly votes: number; readonly agreed: number }
  | ({ readonly kind: 'split' | 'newest' } & PairSplit);

/** One row of `coalitions-blocs.csv`. */
export interface BlocRow {
  readonly session: string;
  readonly bloc: 'government' | 'opposition';
  /** The bloc's parties on any counted vote of the session, in code order. */
  readonly parties: readonly string[];
  /** Pair comparisons: in each vote, every pair of the bloc's parties that both took a side. */
  readonly votes: number;
  /** The comparisons where the two parties took the same side. */
  readonly agreed: number;
  /** `agreed / votes`, 0–100, the pooled pair agreement; `null` without comparisons. */
  readonly share: number | null;
}

/** One vote with each party's side; parties without a side and "no party" are left out. */
interface SidedVote {
  readonly voteId: string;
  readonly ballotId: string;
  readonly session: string;
  readonly voteDate: string;
  readonly report: string;
  readonly title: string;
  readonly sides: ReadonlyMap<string, VoteSide>;
}

/** One session's votes, as the choice of session sees them. */
interface SessionVotes {
  readonly session: string;
  readonly votes: readonly SidedVote[];
  readonly newestVote: string;
}

/** What the splits and blocs files are built from. */
export interface CoalitionsAnalysis {
  /** The session the drill-down shows; `null` without votes. */
  readonly chosen: { readonly session: string; readonly votes: number; readonly newestVote: string } | null;
  readonly splits: SummaryTable;
  readonly blocs: SummaryTable;
  /** The newest vote of the sessions the blocs file holds; `null` without any. */
  readonly blocsNewestVote: string | null;
}

const byCode = (a: string, b: string): number => a.localeCompare(b, 'sv');

/** A pair's two parties in code order. */
export function pairOf(one: string, two: string): readonly [string, string] {
  return byCode(one, two) <= 0 ? [one, two] : [two, one];
}

/** `part` of `whole` as a percentage; `null` without a whole. */
export function shareOf(part: number, whole: number): number | null {
  return whole > 0 ? (part / whole) * 100 : null;
}

const fourDecimals = (value: number | null): number | string => (value === null ? '' : Math.round(value * 10_000) / 10_000);

function exportText(row: CsvRow, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? '' : String(value).trim();
}

function exportNumber(row: CsvRow, key: string): number | null {
  const text = exportText(row, key);
  const value = Number(text);
  return text === '' || !Number.isFinite(value) ? null : value;
}

/** Rows of the pairs export; a row without both parties or both counts is skipped and counted. */
export function parsePairRows(rows: readonly CsvRow[]): ParseResult<PartyPair> {
  const records = rows.flatMap((row): PartyPair[] => {
    const shared = exportNumber(row, 'shared_votes');
    const agreed = exportNumber(row, 'aligned_votes');
    const one = exportText(row, 'party1');
    const two = exportText(row, 'party2');
    if (one === '' || two === '' || shared === null || agreed === null) return [];
    const [party1, party2] = pairOf(one, two);
    return [{ party1, party2, shared, agreed }];
  });
  const skipped = rows.length - records.length;
  return { records, skipped, reasons: skipped > 0 ? { 'missing-field': skipped } : {} };
}

const pairCode = (p: { readonly party1: string; readonly party2: string }): string => `${p.party1}–${p.party2}`;

/** Highest share first; equal shares in pair-code order. */
export function byShareThenPair<T extends { readonly party1: string; readonly party2: string }>(share: (item: T) => number): (a: T, b: T) => number {
  return (a, b) => share(b) - share(a) || byCode(pairCode(a), pairCode(b));
}

/** `coalitions-pairs.csv`: every real pair with shared votes, highest share first. */
export function coalitionsPairsSummary(pairs: readonly PartyPair[]): SummaryTable {
  const real = pairs
    .filter((p) => p.party1 !== NO_PARTY && p.party2 !== NO_PARTY && p.shared > 0)
    .map((p) => ({ ...p, share: shareOf(p.agreed, p.shared)! }))
    .sort(byShareThenPair((p) => p.share));
  return {
    columns: ['party1', 'party2', 'shared_votes', 'agreed_votes', 'share'],
    rows: real.map((p) => [p.party1, p.party2, p.shared, p.agreed, fourDecimals(p.share)]),
  };
}

/** Every vote with each party's side, newest first (equal dates by vote id). */
function sidedVotes(rows: readonly BallotPartyRecord[]): SidedVote[] {
  const votes: SidedVote[] = [];
  for (const [voteId, parties] of groupPartyRowsByVote(rows)) {
    const [first] = parties.values();
    const sides = new Map<string, VoteSide>();
    for (const row of parties.values()) {
      const side = majority(row.partyYesVotes, row.partyNoVotes);
      if (side !== null && row.party !== NO_PARTY) sides.set(row.party, side);
    }
    votes.push({
      voteId,
      ballotId: first!.ballotId,
      session: periodOfVote(first!, 'session'),
      voteDate: first!.voteDate,
      report: first!.committeeReport,
      title: first!.title,
      sides,
    });
  }
  return votes.sort((a, b) => b.voteDate.localeCompare(a.voteDate) || a.voteId.localeCompare(b.voteId));
}

/** Every session's votes, oldest first. */
function sessionsOf(votes: readonly SidedVote[]): SessionVotes[] {
  const bySession = new Map<string, SidedVote[]>();
  for (const vote of votes) {
    const list = bySession.get(vote.session) ?? [];
    list.push(vote);
    bySession.set(vote.session, list);
  }
  return [...bySession].filter(([session]) => session !== '').sort(([a], [b]) => a.localeCompare(b))
    .map(([session, list]) => ({ session, votes: list, newestVote: list[0]!.voteDate }));
}

/** The newest session with full records; otherwise the one with the most votes, the newest on a tie. */
function chooseSession(sessions: readonly SessionVotes[]): SessionVotes | null {
  const full = sessions.filter((s) => s.votes.length >= FULL_RECORDS_VOTES);
  if (full.length > 0) return full.at(-1)!;
  return sessions.reduce<SessionVotes | null>((best, s) => (best === null || s.votes.length >= best.votes.length ? s : best), null);
}

/** Every pair of parties that both took a side in at least one vote, in pair-code order. */
function pairsIn(votes: readonly SidedVote[]): (readonly [string, string])[] {
  const pairs = new Map<string, readonly [string, string]>();
  for (const vote of votes) {
    const parties = [...vote.sides.keys()].sort(byCode);
    parties.forEach((one, i) => parties.slice(i + 1).forEach((two) => pairs.set(`${one}–${two}`, [one, two])));
  }
  return [...pairs].sort(([a], [b]) => byCode(a, b)).map(([, pair]) => pair);
}

/** The split of `vote` for the pair, or `null` when either took no side or both took the same one. */
function splitIn(vote: SidedVote, party1: string, party2: string): PairSplit | null {
  const side1 = vote.sides.get(party1);
  const side2 = vote.sides.get(party2);
  if (!side1 || !side2 || side1 === side2) return null;
  const { ballotId, session, voteDate, report, title } = vote;
  return { party1, party2, session, voteId: ballotId, voteDate, report, title, side1, side2 };
}

const SPLIT_COLUMNS = [
  'kind', 'party1', 'party2', 'session', 'votes', 'agreed', 'vote_id', 'vote_date', 'report', 'title', 'side1', 'side2',
] as const;

function splitCells(kind: 'split' | 'newest', s: PairSplit): (string | number)[] {
  return [kind, s.party1, s.party2, s.session, '', '', s.voteId, s.voteDate, s.report, s.title, s.side1, s.side2];
}

/** The splits file's rows for one pair: its counts in the chosen session, its splits there and its newest split. */
function pairRows(chosen: SessionVotes, all: readonly SidedVote[], [party1, party2]: readonly [string, string]): (string | number)[][] {
  const both = chosen.votes.filter((v) => v.sides.has(party1) && v.sides.has(party2));
  const splits = both.flatMap((v) => splitIn(v, party1, party2) ?? []);
  const newest = all.find((v) => splitIn(v, party1, party2) !== null);
  const rows: (string | number)[][] = [];
  if (both.length > 0) {
    rows.push(['pair', party1, party2, chosen.session, both.length, both.length - splits.length, '', '', '', '', '', '']);
  }
  for (const split of splits) rows.push(splitCells('split', split));
  if (newest) rows.push(splitCells('newest', splitIn(newest, party1, party2)!));
  return rows;
}

function splitsSummary(chosen: SessionVotes | null, all: readonly SidedVote[]): SummaryTable {
  if (chosen === null) return { columns: SPLIT_COLUMNS, rows: [] };
  return {
    columns: SPLIT_COLUMNS,
    rows: [
      ['session', '', '', chosen.session, chosen.votes.length, '', '', chosen.newestVote, '', '', '', ''],
      ...pairsIn(all).flatMap((pair) => pairRows(chosen, all, pair)),
    ],
  };
}

/** A bloc's pair comparisons over one session. */
interface BlocTally {
  votes: number;
  agreed: number;
  readonly parties: Set<string>;
}

/** Count every pair of the bloc's parties with a side in one vote: one comparison each, agreed on the same side. */
function tally(bloc: BlocTally, sides: readonly [string, VoteSide][]): void {
  if (sides.length < 2) return;
  for (let i = 0; i < sides.length; i++) {
    for (let j = i + 1; j < sides.length; j++) {
      bloc.votes++;
      if (sides[i]![1] === sides[j]![1]) bloc.agreed++;
    }
  }
  for (const [party] of sides) bloc.parties.add(party);
}

/** One session's two bloc rows; a bloc with no pair comparison has none. */
function blocRows(session: SessionVotes, roles: readonly GovernmentRole[]): (string | number)[][] {
  const government: BlocTally = { votes: 0, agreed: 0, parties: new Set() };
  const opposition: BlocTally = { votes: 0, agreed: 0, parties: new Set() };
  for (const vote of session.votes) {
    const ministers = governmentPartiesOn(roles, vote.voteDate);
    if (ministers.size === 0) continue;
    const sides = [...vote.sides];
    tally(government, sides.filter(([party]) => ministers.has(party)));
    tally(opposition, sides.filter(([party]) => !ministers.has(party)));
  }
  return ([['government', government], ['opposition', opposition]] as const)
    .filter(([, bloc]) => bloc.votes > 0)
    .map(([name, bloc]) => [session.session, name, [...bloc.parties].sort(byCode).join(' '), bloc.votes, bloc.agreed,
      fourDecimals(shareOf(bloc.agreed, bloc.votes))]);
}

/** The chosen session, the splits file and the blocs file, from the per-party ballot rows and the minister roles. */
export function analyseCoalitions(rows: readonly BallotPartyRecord[], roles: readonly GovernmentRole[]): CoalitionsAnalysis {
  const all = sidedVotes(rows);
  const sessions = sessionsOf(all);
  const chosen = chooseSession(sessions);
  const full = sessions.filter((s) => s.votes.length >= FULL_RECORDS_VOTES);
  const shown = full.length > 0 ? full : chosen ? [chosen] : [];
  const blocs = shown.flatMap((s) => blocRows(s, roles));
  const blocSessions = new Set(blocs.map((row) => row[0]));
  const dated = shown.filter((s) => blocSessions.has(s.session)).map((s) => s.newestVote).sort();
  return {
    chosen: chosen ? { session: chosen.session, votes: chosen.votes.length, newestVote: chosen.newestVote } : null,
    splits: splitsSummary(chosen, all),
    blocs: { columns: ['session', 'bloc', 'parties', 'votes', 'agreed', 'share'], rows: blocs },
    blocsNewestVote: dated.at(-1) ?? null,
  };
}

// ─── Parsers of the prepared files, for the views ─────────────────────────────

const isSide = (value: string): value is VoteSide => value === 'yes' || value === 'no';

/** Rows of `coalitions-pairs.csv`; a row without both parties or counts is skipped, never counted as 0. */
export function parseCoalitionsPairs(rows: readonly CSVRow[]): PairAgreement[] {
  return rows.flatMap((row) => {
    const party1 = cellText(row, 'party1');
    const party2 = cellText(row, 'party2');
    const shared = cellNumber(row, 'shared_votes');
    const agreed = cellNumber(row, 'agreed_votes');
    if (!party1 || !party2 || shared === null || agreed === null) return [];
    return [{ party1, party2, shared, agreed, share: cellNumber(row, 'share') }];
  });
}

function parseSplit(row: CSVRow, kind: 'split' | 'newest'): SplitRow[] {
  const side1 = cellText(row, 'side1');
  const side2 = cellText(row, 'side2');
  const voteId = cellText(row, 'vote_id');
  if (!isSide(side1) || !isSide(side2) || !voteId) return [];
  return [{
    kind,
    party1: cellText(row, 'party1'),
    party2: cellText(row, 'party2'),
    session: cellText(row, 'session'),
    voteId,
    voteDate: cellText(row, 'vote_date'),
    report: cellText(row, 'report'),
    // Keep the title as written: it may hold line breaks.
    title: String(row.title ?? '').trim(),
    side1,
    side2,
  }];
}

/** Rows of `coalitions-splits.csv`; an unknown kind or an unreadable row is skipped. */
export function parseCoalitionsSplits(rows: readonly CSVRow[]): SplitRow[] {
  return rows.flatMap((row): SplitRow[] => {
    const kind = cellText(row, 'kind');
    const session = cellText(row, 'session');
    const votes = cellNumber(row, 'votes');
    if (kind === 'session') {
      return session && votes !== null ? [{ kind, session, votes, newestVote: cellText(row, 'vote_date') }] : [];
    }
    if (kind === 'pair') {
      const agreed = cellNumber(row, 'agreed');
      const party1 = cellText(row, 'party1');
      const party2 = cellText(row, 'party2');
      return party1 && party2 && votes !== null && agreed !== null ? [{ kind, party1, party2, session, votes, agreed }] : [];
    }
    return kind === 'split' || kind === 'newest' ? parseSplit(row, kind) : [];
  });
}

/** Rows of `coalitions-blocs.csv`; an unknown bloc or a row without counts is skipped. */
export function parseCoalitionsBlocs(rows: readonly CSVRow[]): BlocRow[] {
  return rows.flatMap((row): BlocRow[] => {
    const session = cellText(row, 'session');
    const bloc = cellText(row, 'bloc');
    const votes = cellNumber(row, 'votes');
    const agreed = cellNumber(row, 'agreed');
    if (!session || (bloc !== 'government' && bloc !== 'opposition') || votes === null || agreed === null) return [];
    return [{ session, bloc, parties: cellText(row, 'parties').split(' ').filter(Boolean), votes, agreed, share: cellNumber(row, 'share') }];
  });
}
