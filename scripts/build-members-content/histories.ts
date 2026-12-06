/**
 * @module Scripts/BuildMembersContent/Histories
 * @description Members' voting histories (unit U8, MembersContentBuilder,
 * AC8.6.1, AC8.6.2).
 *
 * - {@link seatedMembers}: the members seated now, from the CIA politician
 *   export (`active_parliament = t`). A member whose first assignment falls
 *   after the start of the term took their seat mid-term, and that date is
 *   kept as `tookSeatOn`.
 * - {@link termSessions}: the Riksdag sessions from the start of the term to
 *   today, which the vote list is asked for.
 * - {@link buildHistory}: every vote of the term, newest first, each with
 *   its date, matter and vote (AC8.6.1). Votes repeated across pages are
 *   kept once, votes from before the term are left out, and the first
 *   vote's date is `firstVoteDate`, so a mid-term member's history starts
 *   there (AC8.6.2).
 * - {@link buildHistoryIndex}: id, name and party of every member, sorted
 *   by name, for the page's member search.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { CsvRow } from '../../src/browser/shared/analytics/records.js';
import { sessionFor, toIsoDate, type Term } from '../../src/browser/shared/analytics/periods.js';
import type { RiksdagVote } from './riksdag-votes.js';

export interface SeatedMember {
  personId: string;
  name: string;
  party: string;
  /** The day a mid-term member took their seat; `null` when seated since the term began. */
  tookSeatOn: string | null;
}

export type HistoryVote = RiksdagVote;

export interface VotingHistory {
  version: 1;
  personId: string;
  name: string;
  party: string;
  /** Term id, for example `2026–2030`. */
  term: string;
  termStart: string;
  tookSeatOn: string | null;
  /** The date of the member's first vote this term; `null` without votes. */
  firstVoteDate: string | null;
  generatedAt: string;
  /** Newest first. */
  votes: HistoryVote[];
}

export interface HistoryIndex {
  version: 1;
  generatedAt: string;
  term: string;
  members: Array<{ id: string; name: string; party: string }>;
}

function text(row: CsvRow, key: string): string {
  const value = row[key];
  return value === null || value === undefined ? '' : String(value).trim();
}

/**
 * A Riksdag person id. The CSV parser types ids as numbers and drops the
 * single leading `0` every CIA id has; it is put back, as U3's records do.
 */
function personId(row: CsvRow): string {
  const value = row.person_id;
  if (typeof value === 'number') return Number.isSafeInteger(value) && value > 0 ? `0${value}` : '';
  return text(row, 'person_id');
}

export function seatedMembers(rows: readonly CsvRow[], term: Term): SeatedMember[] {
  const members: SeatedMember[] = [];
  for (const row of rows) {
    const id = personId(row);
    if (!id || text(row, 'active_parliament') !== 't') continue;
    const name = `${text(row, 'first_name')} ${text(row, 'last_name')}`.trim();
    if (!name) continue;
    const firstAssignment = toIsoDate(text(row, 'first_assignment_date'));
    members.push({
      personId: id,
      name,
      party: text(row, 'party'),
      tookSeatOn: firstAssignment && firstAssignment > term.start ? firstAssignment : null,
    });
  }
  return members;
}

/** The sessions (`rm`) from the start of `term` to `today`, oldest first. */
export function termSessions(term: Term, today: string): string[] {
  const first = Number(sessionFor(term.start).slice(0, 4));
  const last = Number(sessionFor(today).slice(0, 4));
  const sessions: string[] = [];
  for (let year = first; year <= last; year += 1) sessions.push(`${year}/${String((year + 1) % 100).padStart(2, '0')}`);
  return sessions;
}

function newestFirst(a: HistoryVote, b: HistoryVote): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return a.voteId < b.voteId ? -1 : a.voteId > b.voteId ? 1 : 0;
}

export function buildHistory(member: SeatedMember, votes: readonly RiksdagVote[], context: { term: Term; generatedAt: string }): VotingHistory {
  const unique = new Map<string, HistoryVote>();
  for (const vote of votes) {
    if (vote.date < context.term.start || unique.has(vote.voteId)) continue;
    unique.set(vote.voteId, { ...vote });
  }
  const sorted = [...unique.values()].sort(newestFirst);
  return {
    version: 1,
    personId: member.personId,
    name: member.name,
    party: member.party,
    term: context.term.id,
    termStart: context.term.start,
    tookSeatOn: member.tookSeatOn,
    firstVoteDate: sorted.at(-1)?.date ?? null,
    generatedAt: context.generatedAt,
    votes: sorted,
  };
}

export function buildHistoryIndex(members: readonly SeatedMember[], context: { term: Term; generatedAt: string }): HistoryIndex {
  return {
    version: 1,
    generatedAt: context.generatedAt,
    term: context.term.id,
    members: members
      .map((member) => ({ id: member.personId, name: member.name, party: member.party }))
      .sort((a, b) => a.name.localeCompare(b.name, 'sv')),
  };
}
