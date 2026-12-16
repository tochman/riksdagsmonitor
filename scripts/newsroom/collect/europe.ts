/**
 * @module scripts/newsroom/collect/europe
 * @description What the European Parliament has decided lately, for the
 * context of an article (US-0211): the texts it adopted in the three weeks
 * before the run, and a few roll-call votes with how the Swedish members
 * voted. It is read through the project's own MCP server, the Supabase
 * function `mcp-europe`. The key in `EP_MCP_TOKEN` is for that server alone.
 *
 * Only votes on a whole text are used. Most votes are on single changes, and
 * their result says nothing about the text. On the day itself the Parliament
 * has not yet said what each vote was on, so such a sitting is passed over.
 */

import { cutText, stripMarkup } from './digest.js';
import type { FetchFn } from './guarded-fetch.js';
import { callOwnServer, isRow, type OwnServer, type Row } from './mcp-tool.js';
import { addDays } from './run-request.js';

/** The project's MCP server for the European Parliament's open data. */
export const EUROPE_MCP_URL = 'https://sgjqjmsrxdpoesejfqea.supabase.co/functions/v1/mcp-europe';
/** The European Parliament's open data, for readers. */
export const EUROPE_URL = 'https://data.europarl.europa.eu/';

/** Days looked back. The Parliament often has two to three weeks between its sittings. */
export const EUROPE_DAYS_BACK = 21;
/** Adopted texts read; the digest holds those that fit. */
const TEXTS_MAX = 40;
/** Votes in the digest, at most. */
const VOTES_MAX = 4;
/** Days with adopted texts that are searched for votes, the newest first. */
const DAYS_MAX = 3;
/** Votes read on a subject. The one on the whole text is among the last. */
const VOTES_READ = 5;
/** A title's length in the digest. Some run to several hundred characters. */
const TITLE_MAX_CHARS = 180;

/** What the Parliament calls a vote on a whole text. */
const WHOLE_TEXTS: ReadonlySet<string> = new Set([
  'Motion for a resolution (as a whole)', 'Motion for a resolution', 'Text as a whole', 'Joint text', 'Provisional agreement',
  'Commission proposal', 'Commission proposal to the Council', 'Draft Council decision', 'Proposal for a decision',
]);

/** A text the Parliament has adopted. */
export interface EuropeText { id: string; date: string; title: string }
/** How many Swedish members voted one way, by political group. */
export type GroupCounts = Readonly<Record<string, number>>;
/** A roll-call vote on a whole text. */
export interface EuropeVote {
  date: string;
  title: string;
  /** What was voted on, in the Parliament's words. */
  on: string;
  result: string;
  for: number;
  against: number;
  abstained: number;
  swedish: { for: GroupCounts; against: GroupCounts; abstained: GroupCounts; didNotVote: GroupCounts; corrected: number };
}
export interface EuropeNews {
  from: string;
  to: string;
  /** Texts adopted in the period; `texts` holds the newest of them. */
  total: number;
  texts: EuropeText[];
  /** Null when the votes could not be read. */
  votes: EuropeVote[] | null;
}

type Ask = (tool: string, args: Row) => Promise<Row | undefined>;

const rows = (value: unknown): Row[] => (Array.isArray(value) ? value.filter(isRow) : []);

/** The English title, or the Swedish one. */
function titleOf({ title }: Row): string | undefined {
  if (!isRow(title)) return undefined;
  return [title.en, title.sv].find((text): text is string => typeof text === 'string' && text !== '');
}

function countGroups(members: unknown): GroupCounts {
  const counts: Record<string, number> = {};
  for (const { group } of rows(members)) {
    const name = typeof group === 'string' ? group : 'group not given';
    counts[name] = (counts[name] ?? 0) + 1;
  }
  return counts;
}

/** A vote with every figure there, on a whole text. Anything else gives undefined. */
function wholeTextVote(vote: Row, date: string, title: string): EuropeVote | undefined {
  const on = isRow(vote.part) ? vote.part.en : undefined;
  const members = isRow(vote.membersFrom) ? vote.membersFrom.votes : undefined;
  if (typeof on !== 'string' || !WHOLE_TEXTS.has(on) || !isRow(members)) return undefined;
  if (typeof vote.result !== 'string' || typeof vote.for !== 'number' || typeof vote.against !== 'number' || typeof vote.abstained !== 'number') return undefined;
  const corrected = isRow(members.saidAfterwardsTheyMeant) ? Object.values(members.saidAfterwardsTheyMeant).flatMap(rows).length : 0;
  return {
    date, title, on, result: vote.result.toLowerCase(), for: vote.for, against: vote.against, abstained: vote.abstained,
    swedish: {
      for: countGroups(members.for), against: countGroups(members.against), abstained: countGroups(members.abstained),
      didNotVote: countGroups(members.didNotVote), corrected,
    },
  };
}

/** The votes on whole texts of one day, the subjects with the most votes first. */
async function votesOn(ask: Ask, date: string, wanted: number): Promise<EuropeVote[]> {
  const day = await ask('europe_votes', { date });
  if (day === undefined) throw new Error('europe-no-votes');
  const subjects = rows(day.subjects)
    .filter((subject) => typeof subject.rollCalls === 'number' && subject.rollCalls > 0 && titleOf(subject) !== undefined)
    .sort((a, b) => Number(b.rollCalls) - Number(a.rollCalls))
    .slice(0, wanted);
  const found = await Promise.allSettled(subjects.map(async (subject) => {
    const answer = await ask('europe_votes', { date, about: subject.id, country: 'SE', limit: VOTES_READ });
    if (answer === undefined) throw new Error('europe-no-votes');
    return rows(rows(answer.subjects)[0]?.shown)
      .map((vote) => wholeTextVote(vote, date, titleOf(subject) ?? ''))
      .find((vote) => vote !== undefined);
  }));
  if (found.length > 0 && found.every(({ status }) => status === 'rejected')) throw new Error('europe-no-votes');
  return found.flatMap((result) => (result.status === 'fulfilled' && result.value !== undefined ? [result.value] : []));
}

async function latestVotes(ask: Ask, dates: readonly string[]): Promise<EuropeVote[] | null> {
  const votes: EuropeVote[] = [];
  try {
    for (const date of dates) {
      if (votes.length >= VOTES_MAX) break;
      votes.push(...await votesOn(ask, date, VOTES_MAX - votes.length));
    }
  } catch {
    // The texts are worth having without the votes, and the digest says that they are missing.
    return votes.length > 0 ? votes : null;
  }
  return votes;
}

/** What was adopted in the three weeks up to `to`, and the latest votes. */
export async function fetchEuropeNews(fetchFn: FetchFn, token: string | undefined, to: string): Promise<EuropeNews> {
  const server: OwnServer = { name: 'europe', url: EUROPE_MCP_URL, token };
  const ask: Ask = (tool, args) => callOwnServer(fetchFn, server, tool, args);
  const from = addDays(to, -EUROPE_DAYS_BACK);
  const answer = await ask('europe_adopted_texts', { from, to, limit: TEXTS_MAX });
  if (answer === undefined || typeof answer.total !== 'number') throw new Error('europe-no-data');
  const texts = rows(answer.texts).flatMap((row): EuropeText[] => {
    const title = titleOf(row);
    return typeof row.id === 'string' && typeof row.date === 'string' && title !== undefined ? [{ id: row.id, date: row.date, title }] : [];
  });
  const dates = [...new Set(texts.map(({ date }) => date))].sort().reverse().slice(0, DAYS_MAX);
  return { from, to, total: answer.total, texts, votes: await latestVotes(ask, dates) };
}

/** A title without the Parliament's mark for the kind of procedure, such as `***I`. */
const shortTitle = (title: string): string => cutText(stripMarkup(title).replace(/\s*\*{1,3}I{0,3}$/, ''), TITLE_MAX_CHARS);

function groupsText(label: string, counts: GroupCounts): string[] {
  const groups = Object.entries(counts).sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
  if (groups.length === 0) return [];
  return [`${groups.reduce((sum, [, count]) => sum + count, 0)} ${label} (${groups.map(([name, count]) => `${name} ${count}`).join(', ')})`];
}

function voteLine({ swedish, ...vote }: EuropeVote): string {
  const members = [
    ...groupsText('for', swedish.for), ...groupsText('against', swedish.against),
    ...groupsText('abstained', swedish.abstained), ...groupsText('did not vote', swedish.didNotVote),
  ].join('; ');
  const corrected = swedish.corrected === 0 ? '' : ` ${swedish.corrected} of them said afterwards that they had meant to vote otherwise; the result stands.`;
  return `Vote ${vote.date} on "${shortTitle(vote.title)}" (${vote.on}): ${vote.result}, ${vote.for} for, ${vote.against} against, ${vote.abstained} abstained. Swedish members: ${members}.${corrected}`;
}

/** The news as whole lines of at most `max` characters together: the votes first, then the texts that fit. */
export function europeDigest({ from, to, total, texts, votes }: EuropeNews, max: number): string {
  if (total === 0) return `The European Parliament adopted no texts from ${from} to ${to}.`;
  const lines = [
    `The European Parliament adopted ${total} texts from ${from} to ${to}.`,
    ...(votes === null ? ['Its votes could not be read for this run.'] : votes.map(voteLine)),
    ...(votes?.length === 0 ? ['No roll-call vote on a whole text has been published with its title yet.'] : []),
  ];
  const lastLine = (listed: number): string => (listed < total ? `${total - listed} more adopted texts are not listed here.` : '');
  let listed = 0;
  let length = lines.join('\n').length;
  for (const { id, date, title } of texts) {
    const line = `Adopted ${date}: ${shortTitle(title)} (${id})`;
    if (length + line.length + lastLine(0).length + 2 > max) break;
    lines.push(line);
    length += line.length + 1;
    listed += 1;
  }
  return [...lines, lastLine(listed)].filter((line) => line !== '').join('\n');
}
