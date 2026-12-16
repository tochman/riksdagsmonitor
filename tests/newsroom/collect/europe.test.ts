/**
 * @module tests/newsroom/collect/europe.test
 * @description What the European Parliament has decided lately, read through
 * the project's own MCP server (US-0211). A small fake of that server answers.
 */

import { describe, expect, it } from 'vitest';

import { DIGEST_MAX_CHARS } from '../../../scripts/newsroom/bundle/types.js';
import { europeDigest, fetchEuropeNews, EUROPE_MCP_URL, type EuropeNews } from '../../../scripts/newsroom/collect/europe.js';
import type { FetchFn } from '../../../scripts/newsroom/collect/guarded-fetch.js';

type Args = Record<string, unknown>;
interface Asked { url: string; authorization: string | null; name: string; args: Args }

const reply = (answer: unknown, isError = false): Response => new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { isError, content: [{ type: 'text', text: JSON.stringify(answer) }] } }));
const en = (title: string): { sv: null; en: string } => ({ sv: null, en: title });
const people = (...groups: string[]): { name: string; group: string }[] => groups.map((group, i) => ({ name: `Member ${i}`, group }));

const TEXTS = { total: 3, texts: [
  { id: 'TA-10-2026-0402', date: '2026-12-16', title: en('Today\'s text') },
  { id: 'TA-10-2026-0391', date: '2026-12-15', title: { sv: 'Batterier', en: 'Batteries' } },
  { id: 'TA-10-2026-0350', date: '2026-11-26', title: { sv: 'Bara svenska', en: null } },
] };
const vote = (part: string | null, result = 'ADOPTED', extra: Args = {}): Args => ({
  part: { sv: null, en: part }, result, for: 445, against: 120, abstained: 30,
  membersFrom: { country: 'SE', votes: { for: people('PPE', 'S&D', 'PPE'), against: people('ECR'), abstained: [], didNotVote: people('Renew'), saidAfterwardsTheyMeant: { for: [], against: [], abstained: [] } } },
  ...extra,
});
const DAYS: Record<string, unknown[]> = {
  '2026-12-16': [{ id: 'A', title: { sv: null, en: null }, rollCalls: 9 }],
  '2026-12-15': [{ id: 'B', title: en('Small'), rollCalls: 1 }, { id: 'C', title: en('Batteries ***I'), rollCalls: 10 }, { id: 'D', title: en('By hand'), rollCalls: 0 }],
  '2026-11-26': [],
};

/** A fake server; `shown` gives the votes on a subject, the latest first. */
function server(shown: (subject: string) => unknown[] | Response, overrides: { texts?: unknown; day?: (date: string) => Response } = {}): { fetchFn: FetchFn; asked: Asked[] } {
  const asked: Asked[] = [];
  const fetchFn: FetchFn = (input, init) => {
    const { params: { name, arguments: args } } = JSON.parse(String(init?.body)) as { params: { name: string; arguments: Args } };
    asked.push({ url: String(input), authorization: new Headers(init?.headers).get('Authorization'), name, args });
    if (name === 'europe_adopted_texts') return Promise.resolve(reply(overrides.texts ?? TEXTS));
    if (args.about === undefined) return Promise.resolve(overrides.day?.(String(args.date)) ?? reply({ subjects: DAYS[String(args.date)] }));
    const votes = shown(String(args.about));
    return Promise.resolve(votes instanceof Response ? votes : reply({ subjects: [{ id: args.about, shown: votes }] }));
  };
  return { fetchFn, asked };
}

const read = (fetchFn: FetchFn): Promise<EuropeNews> => fetchEuropeNews(fetchFn, 'key-1', '2026-12-16');

describe('fetchEuropeNews', () => {
  it('reads three weeks of adopted texts and the latest votes from our own server, with the key', async () => {
    const { fetchFn, asked } = server(() => [vote('Commission proposal')]);
    const news = await read(fetchFn);
    expect(asked[0]).toEqual({ url: EUROPE_MCP_URL, authorization: 'Bearer key-1', name: 'europe_adopted_texts', args: { from: '2026-11-25', to: '2026-12-16', limit: 40 } });
    expect(news.texts.map(({ title }) => title)).toEqual(['Today\'s text', 'Batteries', 'Bara svenska']);
    // The busiest subject first; a subject without a title or a roll call is never asked for.
    expect(asked.flatMap(({ args }) => args.about ?? [])).toEqual(['C', 'B']);
    expect(news.votes?.[0]).toEqual({
      date: '2026-12-15', title: 'Batteries ***I', on: 'Commission proposal', result: 'adopted', for: 445, against: 120, abstained: 30,
      swedish: { for: { PPE: 2, 'S&D': 1 }, against: { ECR: 1 }, abstained: {}, didNotVote: { Renew: 1 }, corrected: 0 },
    });
  });

  it('uses the vote on the whole text, never one on a change or a procedure', async () => {
    const { fetchFn } = server((subject) => (subject === 'C'
      ? [vote('Request for referral back to committee'), vote('Motion for a resolution (as a whole)', 'REJECTED'), vote('Recital E')]
      : [vote('Decision to enter into interinstitutional negotiations'), vote('§ 4'), vote(null)]));
    expect((await read(fetchFn)).votes?.map(({ title, on, result }) => [title, on, result])).toEqual([['Batteries ***I', 'Motion for a resolution (as a whole)', 'rejected']]);
  });

  it('leaves out a vote without its figures or without the names, instead of counting it as 0', async () => {
    const { fetchFn } = server((subject) => [vote('Joint text', 'ADOPTED', subject === 'C' ? { for: null } : { membersFrom: { country: 'SE', votes: null } })]);
    expect((await read(fetchFn)).votes).toEqual([]);
  });

  it('keeps the votes it could read, and says when it could read none', async () => {
    const some = server((subject) => (subject === 'C' ? new Response('', { status: 500 }) : [vote('Joint text')]));
    expect((await read(some.fetchFn)).votes?.map(({ title }) => title)).toEqual(['Small']);
    const none = server(() => new Response('', { status: 500 }));
    expect((await read(none.fetchFn)).votes).toBeNull();
    const noDays = server(() => [], { day: () => reply({}, true) });
    expect(await read(noDays.fetchFn)).toMatchObject({ total: 3, votes: null });
  });

  it('asks for no votes when nothing was adopted', async () => {
    const { fetchFn, asked } = server(() => [], { texts: { total: 0, texts: [] } });
    expect(await read(fetchFn)).toMatchObject({ total: 0, texts: [], votes: [] });
    expect(asked).toHaveLength(1);
  });

  it('fails without a key, and when the server refuses or cannot answer', async () => {
    const { fetchFn, asked } = server(() => []);
    await expect(fetchEuropeNews(fetchFn, undefined, '2026-12-16')).rejects.toThrow('europe-no-key');
    await expect(fetchEuropeNews(fetchFn, '', '2026-12-16')).rejects.toThrow('europe-no-key');
    expect(asked).toHaveLength(0);
    await expect(read(() => Promise.resolve(new Response('', { status: 401 })))).rejects.toThrow('europe-status-401');
    await expect(read(() => Promise.resolve(reply('down', true)))).rejects.toThrow('europe-no-data');
  });
});

describe('europeDigest', () => {
  const news = async (): Promise<EuropeNews> => read(server(() => [vote('Commission proposal')]).fetchFn);

  it('says what each vote was on, its result and how the Swedish members voted', async () => {
    const [head, first] = europeDigest(await news(), DIGEST_MAX_CHARS).split('\n');
    expect(head).toBe('The European Parliament adopted 3 texts from 2026-11-25 to 2026-12-16.');
    expect(first).toBe('Vote 2026-12-15 on "Batteries" (Commission proposal): adopted, 445 for, 120 against, 30 abstained. Swedish members: 3 for (PPE 2, S&D 1); 1 against (ECR 1); 1 did not vote (Renew 1).');
  });

  it('notes members who said afterwards that they meant something else', async () => {
    const base = await news();
    const [first] = base.votes ?? [];
    const digest = europeDigest({ ...base, votes: [{ ...first, swedish: { ...first.swedish, corrected: 2 } }] }, DIGEST_MAX_CHARS);
    expect(digest).toContain('2 of them said afterwards that they had meant to vote otherwise; the result stands.');
  });

  it('holds whole lines only, under the cap, and counts the texts left out', async () => {
    const base = await news();
    const many: EuropeNews = { ...base, total: 60, texts: Array.from({ length: 40 }, (_, i) => ({ id: `TA-${i}`, date: '2026-12-15', title: 'x'.repeat(400) })), votes: Array.from({ length: 4 }, () => ({ ...(base.votes ?? [])[0], title: 'y'.repeat(400) })) };
    const digest = europeDigest(many, DIGEST_MAX_CHARS);
    expect(digest.length).toBeLessThanOrEqual(DIGEST_MAX_CHARS);
    const listed = digest.split('\n').filter((line) => line.startsWith('Adopted '));
    expect(listed.length).toBeGreaterThan(0);
    for (const line of listed) expect(line).toMatch(/… \(TA-\d+\)$/);
    expect(digest.endsWith(`\n${60 - listed.length} more adopted texts are not listed here.`)).toBe(true);
  });

  it('says when there is nothing, or when the votes are missing', async () => {
    const base = await news();
    expect(europeDigest({ ...base, total: 0, texts: [], votes: [] }, DIGEST_MAX_CHARS)).toBe('The European Parliament adopted no texts from 2026-11-25 to 2026-12-16.');
    expect(europeDigest({ ...base, votes: null }, DIGEST_MAX_CHARS)).toContain('Its votes could not be read for this run.');
    expect(europeDigest({ ...base, votes: [] }, DIGEST_MAX_CHARS)).toContain('No roll-call vote on a whole text has been published with its title yet.');
  });
});
