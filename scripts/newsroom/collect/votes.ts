/**
 * @module scripts/newsroom/collect/votes
 * @description The chamber's recorded votes of the run window, with what each
 * vote was on, its counts and how the parties voted. The server has no search
 * by day, and its calendar cuts a day's list of reports short, so the votes
 * are found through the votes of one constituency: every member has a row in
 * every vote, present or not. A reply that may be cut is a failure, so a vote
 * is never left out in silence.
 */

import { DIGEST_MAX_CHARS } from '../bundle/types.js';
import type { Clock } from '../shared/clock.js';
import { stripMarkup } from './digest.js';
import type { SourceRow } from './projection.js';

/** The constituency and the parties whose rows list the votes; the smallest one, so that a session fits in a reply. */
const LISTING = { valkrets: 'Gotlands län', parties: ['S', 'M'] } as const;
/** Rows per listing; the server's maximum. A session has about 800 votes. */
const LISTING_ROWS_MAX = 1_000;
/** Calls at the same time. */
const CONCURRENCY = 4;
/** Tries per call, and the gap between them: a busy day takes some 70 calls, and one dropped connection must not cost them all. */
const TRIES = 3;
const RETRY_GAP_MS = 2_000;
/** Subjects without a recorded vote named per report. */
const WITHOUT_VOTE_MAX = 4;

const DIGEST_HEAD = 'Recorded votes in the chamber. Yes is for the committee\'s proposal, no is for the reservation against it. Each vote is only on the point it names. Reports decided without any recorded vote are not listed.';

/** How a party voted on a point. */
export interface PartyVote {
  party: string;
  yes: number;
  no: number;
  abstained: number;
}

/** One recorded vote: a point of a committee report. */
export interface VotePoint {
  punkt: string;
  /** What the point is about; empty when the report could not be read. */
  subject: string;
  date: string;
  yes: number;
  no: number;
  abstained: number;
  absent: number;
  parties: PartyVote[];
}

/** A committee report with at least one recorded vote in the window. */
export interface VoteFact {
  rm: string;
  beteckning: string;
  title: string;
  hadReservations: boolean;
  points: VotePoint[];
  /** The subjects of the report's points that were decided without a recorded vote. */
  withoutVote: string[];
}

/** What {@link searchVotes} needs of the server; `listOf` throws when the list is missing. */
export interface VoteSource {
  request(tool: string, params: Record<string, unknown>): Promise<Record<string, unknown>>;
  listOf(reply: Record<string, unknown>, key: string, tool: string): SourceRow[];
  clock: Clock;
}

function text(row: SourceRow, key: string): string {
  const value = row[key];
  return typeof value === 'string' ? value : '';
}

/** The sessions the days can belong to; a session starts in September, on a day that varies. */
export function sessionsOf(from: string, to: string): string[] {
  const sessions = new Set<string>();
  for (const day of [from, to]) {
    const year = Number(day.slice(0, 4));
    const month = Number(day.slice(5, 7));
    const starts = month < 9 ? [year - 1] : month === 9 ? [year - 1, year] : [year];
    for (const start of starts) sessions.add(`${start}/${String((start + 1) % 100).padStart(2, '0')}`);
  }
  return [...sessions].sort();
}

async function inParallel<T, R>(items: readonly T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await work(items[index]);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return results;
}

/** The ids of the window's votes on committee reports; a vote on a prime minister has a number for a report. */
async function listVotes(source: VoteSource, from: string, to: string): Promise<string[]> {
  const ids = new Set<string>();
  for (const rm of sessionsOf(from, to)) {
    for (const parti of LISTING.parties) {
      const reply = await source.request('search_voteringar', { rm, valkrets: LISTING.valkrets, parti, antal: LISTING_ROWS_MAX });
      const rows = source.listOf(reply, 'roster', 'search_voteringar');
      if (rows.length >= LISTING_ROWS_MAX) throw new Error('votes-truncated');
      for (const row of rows) {
        const date = text(row, 'datum').slice(0, 10);
        if (date >= from && date <= to && /^\p{L}/u.test(text(row, 'beteckning'))) ids.add(text(row, 'votering_id'));
      }
    }
  }
  return [...ids];
}

interface Counted {
  rm: string;
  beteckning: string;
  title: string;
  dokId: string;
  point: VotePoint;
}

async function countVote(source: VoteSource, id: string): Promise<Counted> {
  const reply = await source.request('get_votering', { votering_id: id });
  const parties = source.listOf(reply, 'per_parti', 'get_votering');
  const [total] = source.listOf({ totalt: [reply.totalt] }, 'totalt', 'get_votering');
  if (total === undefined || ![total.ja, total.nej, total.avstar, total.franvarande].every((count) => typeof count === 'number')) throw new Error('votes-without-counts');
  return {
    rm: text(reply, 'rm'),
    beteckning: text(reply, 'beteckning'),
    title: text(reply, 'titel'),
    dokId: text(reply, 'behandlat_dok_id'),
    point: {
      punkt: text(reply, 'punkt'),
      subject: '',
      date: text(reply, 'datum').slice(0, 10),
      yes: Number(total.ja),
      no: Number(total.nej),
      abstained: Number(total.avstar),
      absent: Number(total.franvarande),
      parties: parties.map((row) => ({ party: text(row, 'parti'), yes: Number(row.ja), no: Number(row.nej), abstained: Number(row.avstar) })),
    },
  };
}

/** The points of a report; none when it cannot be read, since the votes hold without them. */
async function readPoints(source: VoteSource, dokId: string): Promise<SourceRow[]> {
  if (dokId === '') return [];
  try {
    return source.listOf(await source.request('get_dokument', { dok_id: dokId, inkludera_text: false }), 'utskottsforslag', 'get_dokument');
  } catch {
    return [];
  }
}

/** The same source, with each call tried again when it fails. */
function withRetries(source: VoteSource): VoteSource {
  return {
    ...source,
    async request(tool, params) {
      for (let attempt = 1; ; attempt += 1) {
        try {
          return await source.request(tool, params);
        } catch (error) {
          if (attempt === TRIES) throw error;
          await source.clock.sleep(RETRY_GAP_MS);
        }
      }
    },
  };
}

/** Every committee report voted on in the window, with its votes. */
export async function searchVotes(server: VoteSource, window: { from_date: string; to_date: string }): Promise<VoteFact[]> {
  const source = withRetries(server);
  const counted = await inParallel(await listVotes(source, window.from_date, window.to_date), (id) => countVote(source, id));
  const reports = Map.groupBy(counted, (vote) => `${vote.rm}:${vote.beteckning}`);
  return inParallel([...reports.values()], async (votes) => {
    const { rm, beteckning, title, dokId } = votes[0];
    const proposals = await readPoints(source, dokId);
    const subjectOf = (punkt: string): string => text(proposals.find((row) => text(row, 'punkt') === punkt) ?? {}, 'rubrik');
    return {
      rm,
      beteckning,
      title,
      hadReservations: votes.some(({ point }) => point.no > 0),
      points: votes.map(({ point }) => ({ ...point, subject: subjectOf(point.punkt) })).sort((a, b) => Number(a.punkt) - Number(b.punkt)),
      withoutVote: proposals.filter((row) => text(row, 'beslutstyp') === 'acklamation').map((row) => text(row, 'rubrik')),
    };
  });
}

function sideText(name: string, point: VotePoint, count: (party: PartyVote) => number): string {
  const parties = point.parties.filter((party) => count(party) > 0).sort((a, b) => count(b) - count(a));
  return parties.length === 0 ? '' : ` ${name}: ${parties.map((party) => `${party.party} ${count(party)}`).join(', ')}.`;
}

function pointLine(fact: VoteFact, point: VotePoint, first: boolean): string {
  const on = point.subject === '' ? `point ${point.punkt} (subject not known)` : `point ${point.punkt}, "${point.subject}"`;
  const shown = fact.withoutVote.slice(0, WITHOUT_VOTE_MAX).map((subject) => `"${subject}"`).join(', ');
  const more = fact.withoutVote.length > WITHOUT_VOTE_MAX ? ` and ${fact.withoutVote.length - WITHOUT_VOTE_MAX} more` : '';
  return `${point.date} ${fact.rm}:${fact.beteckning} ${fact.title}, ${on}: ${point.yes} yes, ${point.no} no, ${point.abstained} abstained, ${point.absent} absent.`
    + sideText('Yes', point, (party) => party.yes)
    + sideText('No', point, (party) => party.no)
    + sideText('Abstained', point, (party) => party.abstained)
    + (first && shown !== '' ? ` Decided in the same report without a recorded vote: ${shown}${more}.` : '');
}

/** The votes in words, the closest first; only whole lines, and it says how many votes did not fit. */
export function votesDigest(facts: readonly VoteFact[]): string {
  const lines = facts
    .flatMap((fact) => fact.points.map((point, index) => ({ margin: Math.abs(point.yes - point.no), line: stripMarkup(pointLine(fact, point, index === 0)) })))
    .sort((a, b) => a.margin - b.margin)
    .map(({ line }) => line);
  if (lines.length === 0) return 'No committee report had a recorded vote in the window.';
  const leftOut = (count: number): string => `${count} more recorded votes, with wider margins, are not listed here.`;
  const room = DIGEST_MAX_CHARS - leftOut(lines.length).length - 1;
  const kept: string[] = [DIGEST_HEAD];
  let length = DIGEST_HEAD.length;
  for (const line of lines) {
    if (length + 1 + line.length > room) break;
    kept.push(line);
    length += 1 + line.length;
  }
  const missing = lines.length - (kept.length - 1);
  return [...kept, ...(missing > 0 ? [leftOut(missing)] : [])].join('\n');
}
