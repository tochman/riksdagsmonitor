/**
 * @module Scripts/BuildMembersContent/RiksdagVotes
 * @description Client for the Riksdag open-data vote list (unit U8,
 * MembersContentBuilder, AC8.6.1). The CIA exports in the repository hold
 * party-level ballot summaries only, so each member's own votes come from
 * the public API:
 *
 * `https://data.riksdagen.se/voteringlista/?iid=<id>&rm=<session>&utformat=json&sz=10000`
 *
 * - **Politeness:** at most four requests a second ({@link MIN_INTERVAL_MS}
 *   between request starts) and a 30-second timeout per request.
 * - **Retry:** one retry after a network failure, a timeout, a 429 or a 5xx.
 * - **Paging:** a page that comes back full is followed by the next one
 *   (`p=2`, `p=3`, …), up to {@link MAX_PAGES}.
 * - **Validation:** a reply that is not the expected shape, or a vote with an
 *   unknown choice or date, rejects the whole member (`malformed`), so a
 *   history is never written from data the job could not read.
 *
 * The clock, the sleeper and `fetch` are injected, so tests never wait.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

export const RIKSDAG_VOTES_BASE = 'https://data.riksdagen.se/voteringlista/';

/** At most four requests a second. */
export const MIN_INTERVAL_MS = 250;
/** Rows per page; a member casts far fewer votes in one session. */
export const DEFAULT_PAGE_SIZE = 10_000;
export const MAX_PAGES = 20;
export const RETRY_DELAY_MS = 2_000;
const REQUEST_TIMEOUT_MS = 30_000;

export type VoteChoice = 'yes' | 'no' | 'abstain' | 'absent';

export interface RiksdagVote {
  /** `votering_id`, unique per vote. */
  voteId: string;
  /** ISO date of the vote. */
  date: string;
  /** Riksdag session (`rm`), for example `2026/27`. */
  session: string;
  /** The report voted on (`beteckning`), for example `FiU1`. */
  matter: string;
  /** The point of the report (`punkt`). */
  point: string;
  /** What the vote was about (`avser`), for example `sakfrågan`. */
  subject: string;
  vote: VoteChoice;
}

export type VotesResult =
  | { ok: true; votes: RiksdagVote[] }
  | { ok: false; reason: 'unavailable' | 'malformed'; detail: string };

/** The parts of `fetch` the client uses; Web `fetch` satisfies it. */
export type VotesFetch = (
  url: string,
  init: { method: 'GET'; headers: Record<string, string>; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export interface VoteClientOptions {
  fetch: VotesFetch;
  sleep: (ms: number) => Promise<void>;
  /** Milliseconds since some fixed point; `Date.now` in production. */
  clock: () => number;
  pageSize?: number;
  minIntervalMs?: number;
  retryDelayMs?: number;
}

export interface RiksdagVoteClient {
  /** Every vote of the member in the given sessions. */
  fetchMemberVotes(personId: string, sessions: readonly string[]): Promise<VotesResult>;
}

const CHOICES: Readonly<Record<string, VoteChoice>> = { Ja: 'yes', Nej: 'no', Avstår: 'abstain', Frånvarande: 'absent' };
const DATE_PREFIX = /^(\d{4}-\d{2}-\d{2})/;

/** The vote-list address for one member, session and page. */
export function voteListUrl(personId: string, session: string, page: number, pageSize: number): string {
  const params = new URLSearchParams({ iid: personId, rm: session, utformat: 'json', sz: String(pageSize) });
  if (page > 1) params.set('p', String(page));
  return `${RIKSDAG_VOTES_BASE}?${params.toString()}`;
}

function text(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function toVote(raw: unknown): RiksdagVote | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const voteId = text(record, 'votering_id');
  const session = text(record, 'rm');
  const matter = text(record, 'beteckning');
  const choice = CHOICES[text(record, 'rost') ?? ''];
  const date = DATE_PREFIX.exec(text(record, 'systemdatum') ?? text(record, 'datum') ?? '')?.[1];
  if (!voteId || !session || !matter || !choice || !date || Number.isNaN(Date.parse(date))) return null;
  return { voteId, date, session, matter, point: text(record, 'punkt') ?? '', subject: text(record, 'avser') ?? '', vote: choice };
}

/**
 * Reads a vote-list reply. A single vote may come as an object rather than
 * a list, and no votes as a missing list. Returns `null` for anything else.
 */
export function parseVoteList(body: unknown): RiksdagVote[] | null {
  if (typeof body !== 'object' || body === null) return null;
  const list = (body as Record<string, unknown>).voteringlista;
  if (typeof list !== 'object' || list === null) return null;
  const raw = (list as Record<string, unknown>).votering;
  if (raw === undefined || raw === null) return [];
  const items = Array.isArray(raw) ? raw : [raw];
  const votes: RiksdagVote[] = [];
  for (const item of items) {
    const vote = toVote(item);
    if (!vote) return null;
    votes.push(vote);
  }
  return votes;
}

type PageResult = { ok: true; votes: RiksdagVote[] } | { ok: false; reason: 'unavailable' | 'malformed' | 'retry'; detail: string };

function isRetryable(status: number): boolean {
  return status === 429 || status >= 500;
}

export function createRiksdagVoteClient(options: VoteClientOptions): RiksdagVoteClient {
  const pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE;
  const minInterval = options.minIntervalMs ?? MIN_INTERVAL_MS;
  const retryDelay = options.retryDelayMs ?? RETRY_DELAY_MS;
  let nextSlot = Number.NEGATIVE_INFINITY;

  /** Waits until a request may start, keeping starts at least `minInterval` apart. */
  const pace = async (): Promise<void> => {
    const wait = nextSlot - options.clock();
    if (wait > 0) await options.sleep(wait);
    nextSlot = Math.max(options.clock(), nextSlot) + minInterval;
  };

  const fetchOnce = async (url: string, label: string): Promise<PageResult> => {
    await pace();
    try {
      const response = await options.fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) {
        const detail = `${label}: HTTP ${response.status}`;
        return isRetryable(response.status) ? { ok: false, reason: 'retry', detail } : { ok: false, reason: 'unavailable', detail };
      }
      const votes = parseVoteList(await response.json());
      return votes ? { ok: true, votes } : { ok: false, reason: 'malformed', detail: `${label}: unreadable vote list` };
    } catch (error) {
      return { ok: false, reason: 'retry', detail: `${label}: ${error instanceof Error ? error.message : String(error)}` };
    }
  };

  const fetchPage = async (url: string, label: string): Promise<VotesResult> => {
    const first = await fetchOnce(url, label);
    if (first.ok) return first;
    if (first.reason !== 'retry') return { ok: false, reason: first.reason, detail: first.detail };
    await options.sleep(retryDelay);
    const second = await fetchOnce(url, label);
    if (second.ok) return second;
    return { ok: false, reason: second.reason === 'malformed' ? 'malformed' : 'unavailable', detail: second.detail };
  };

  const fetchSession = async (personId: string, session: string): Promise<VotesResult> => {
    const votes: RiksdagVote[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const result = await fetchPage(voteListUrl(personId, session, page, pageSize), `${personId} ${session} p${page}`);
      if (!result.ok) return result;
      votes.push(...result.votes);
      if (result.votes.length < pageSize) break;
    }
    return { ok: true, votes };
  };

  return {
    async fetchMemberVotes(personId, sessions) {
      const votes: RiksdagVote[] = [];
      for (const session of sessions) {
        const result = await fetchSession(personId, session);
        if (!result.ok) return result;
        votes.push(...result.votes);
      }
      return { ok: true, votes };
    },
  };
}
