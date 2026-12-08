/**
 * @module tests/scripts/build-members-content/riksdag-votes
 * @description The Riksdag open-data vote list client (unit U8, AC8.6.1)
 * with a fake `fetch`, a fake clock and a fake sleeper, so pacing never
 * waits: the request address and parameters, reading the reply, paging,
 * at most four requests a second, one retry, and a malformed reply
 * rejected without a retry.
 */

import { describe, expect, it, vi } from 'vitest';

import {
  RIKSDAG_VOTES_BASE,
  createRiksdagVoteClient,
  parseVoteList,
  voteListUrl,
  type VotesFetch,
} from '../../../scripts/build-members-content/riksdag-votes.js';
import page from '../../fixtures/members/voteringlista-page.json';

const MEMBER = '0999000000001';

type Reply = { status: number; body: unknown } | Error;

/** A fake fetch answering with `replies` in turn, plus a clock that moves only when the sleeper sleeps. */
function fakeIo(replies: Reply[]) {
  let now = 0;
  const starts: number[] = [];
  const urls: string[] = [];
  const fetchFn = vi.fn<VotesFetch>(async (url) => {
    starts.push(now);
    urls.push(url);
    const reply = replies.shift();
    if (!reply) throw new Error(`no reply for ${url}`);
    if (reply instanceof Error) throw reply;
    return { ok: reply.status >= 200 && reply.status < 300, status: reply.status, json: async () => reply.body };
  });
  const sleep = vi.fn(async (ms: number) => {
    now += ms;
  });
  return { fetchFn, sleep, clock: () => now, starts, urls };
}

function client(io: ReturnType<typeof fakeIo>, pageSize = 10000) {
  return createRiksdagVoteClient({ fetch: io.fetchFn, sleep: io.sleep, clock: io.clock, pageSize });
}

describe('voteListUrl', () => {
  it('asks the vote list for one member and session as JSON, with the page size', () => {
    const url = new URL(voteListUrl(MEMBER, '2026/27', 1, 10000));
    expect(`${url.origin}${url.pathname}`).toBe(RIKSDAG_VOTES_BASE);
    expect(url.searchParams.get('iid')).toBe(MEMBER);
    expect(url.searchParams.get('rm')).toBe('2026/27');
    expect(url.searchParams.get('utformat')).toBe('json');
    expect(url.searchParams.get('sz')).toBe('10000');
    expect(url.searchParams.has('p')).toBe(false);
    expect(new URL(voteListUrl(MEMBER, '2026/27', 3, 10000)).searchParams.get('p')).toBe('3');
  });
});

describe('parseVoteList', () => {
  it('reads every vote with its date, session, matter, point and choice (AC8.6.1)', () => {
    const votes = parseVoteList(page);
    expect(votes).toHaveLength(3);
    expect(votes?.[0]).toEqual({
      voteId: 'AAAA0001-0000-0000-0000-000000000001',
      date: '2026-11-25',
      session: '2026/27',
      matter: 'FiU1',
      point: '2',
      subject: 'sakfrågan',
      vote: 'yes',
    });
    expect(votes?.map((vote) => vote.vote)).toEqual(['yes', 'no', 'absent']);
  });

  it('reads a single vote given as an object, and no votes as an empty list', () => {
    const single = { voteringlista: { '@antal': '1', votering: page.voteringlista.votering[0] } };
    expect(parseVoteList(single)).toHaveLength(1);
    expect(parseVoteList({ voteringlista: { '@antal': '0' } })).toEqual([]);
  });

  it('rejects a malformed reply', () => {
    expect(parseVoteList({ something: 'else' })).toBeNull();
    expect(parseVoteList(null)).toBeNull();
    const badVote = { voteringlista: { votering: [{ ...page.voteringlista.votering[0], rost: 'Kanske' }] } };
    expect(parseVoteList(badVote)).toBeNull();
    const badDate = { voteringlista: { votering: [{ ...page.voteringlista.votering[0], systemdatum: 'igår' }] } };
    expect(parseVoteList(badDate)).toBeNull();
  });
});

describe('createRiksdagVoteClient', () => {
  it('fetches every session of the term for the member', async () => {
    const io = fakeIo([{ status: 200, body: page }, { status: 200, body: { voteringlista: { '@antal': '0' } } }]);
    const result = await client(io).fetchMemberVotes(MEMBER, ['2025/26', '2026/27']);
    expect(result).toEqual({ ok: true, votes: parseVoteList(page) });
    expect(io.urls.map((url) => new URL(url).searchParams.get('rm'))).toEqual(['2025/26', '2026/27']);
  });

  it('follows the pages while a page comes back full', async () => {
    const [a, b, c] = page.voteringlista.votering;
    const io = fakeIo([
      { status: 200, body: { voteringlista: { votering: [a, b] } } },
      { status: 200, body: { voteringlista: { votering: [c] } } },
    ]);
    const result = await client(io, 2).fetchMemberVotes(MEMBER, ['2026/27']);
    expect(result.ok && result.votes).toHaveLength(3);
    expect(io.urls.map((url) => new URL(url).searchParams.get('p'))).toEqual([null, '2']);
  });

  it('keeps at most four requests a second', async () => {
    const empty = { status: 200, body: { voteringlista: { '@antal': '0' } } };
    const io = fakeIo([empty, empty, empty, empty, empty]);
    await client(io).fetchMemberVotes(MEMBER, ['2022/23', '2023/24', '2024/25', '2025/26', '2026/27']);
    expect(io.starts).toHaveLength(5);
    for (let index = 1; index < io.starts.length; index += 1) {
      expect(io.starts[index] - io.starts[index - 1]).toBeGreaterThanOrEqual(250);
    }
  });

  it('retries once after a server error or a network failure', async () => {
    const io = fakeIo([{ status: 503, body: null }, { status: 200, body: page }]);
    const result = await client(io).fetchMemberVotes(MEMBER, ['2026/27']);
    expect(result.ok).toBe(true);
    expect(io.fetchFn).toHaveBeenCalledTimes(2);

    const down = fakeIo([new TypeError('fetch failed'), new TypeError('fetch failed')]);
    const failed = await client(down).fetchMemberVotes(MEMBER, ['2026/27']);
    expect(failed).toEqual({ ok: false, reason: 'unavailable', detail: expect.stringContaining('fetch failed') });
    expect(down.fetchFn).toHaveBeenCalledTimes(2);
  });

  it('rejects a malformed reply without retrying', async () => {
    const io = fakeIo([{ status: 200, body: { unexpected: true } }]);
    const result = await client(io).fetchMemberVotes(MEMBER, ['2026/27']);
    expect(result).toEqual({ ok: false, reason: 'malformed', detail: expect.stringContaining('2026/27') });
    expect(io.fetchFn).toHaveBeenCalledTimes(1);
  });

  it('is unavailable when the service answers 5xx twice', async () => {
    const io = fakeIo([{ status: 500, body: null }, { status: 502, body: null }]);
    const result = await client(io).fetchMemberVotes(MEMBER, ['2026/27']);
    expect(result).toEqual({ ok: false, reason: 'unavailable', detail: expect.stringContaining('HTTP 502') });
  });
});
