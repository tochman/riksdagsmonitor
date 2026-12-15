/**
 * @module tests/article-feed/notify
 * @description The notifications, against a fake receiver that checks them as
 * a subscriber does, and the warning about a change without a recorded reason
 * (US-0210: FR4.4, FR5, NFR1, NFR4).
 */

import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { feedChanges, parseSubscribers, run, unexplained, type Deps, type IndexedArticle, type Subscriber } from '../../scripts/notify-article-feed.js';
import { makeRunDir, removeRunDir } from '../newsroom/helpers.js';

const SECRET = 'not-a-real-secret-'.repeat(2);
const TORGNY: Subscriber = { name: 'Torgny', url: 'https://torgny.example/ingest', secret: SECRET };
const OTHER: Subscriber = { name: 'Other', url: 'https://other.example/', secret: `other-${SECRET}` };
const START = Date.parse('2026-12-15T12:00:00Z');

const entry = (id: string, version = 'v1', more: Partial<IndexedArticle> = {}): IndexedArticle => (
  { id, version, status: 'published', hasBody: { en: false, sv: false }, changes: 0, ...more }
);
const WITH_TEXT: Partial<IndexedArticle> = { hasBody: { en: true, sv: true } };

interface Call { url: string; init: RequestInit; timestamp: string; signature: string }

let root: string;
let calls: Call[];
let pauses: number[];
let lines: string[];
let clock: number;
/** What the receiver does with a call: a status, or 0 for a failed connection. */
let answer: (call: Call) => number;

const deps: Deps = {
  send: async (url, init = {}) => {
    const headers = new Headers(init.headers);
    const call: Call = { url: String(url), init, timestamp: headers.get('X-Feed-Timestamp') ?? '', signature: headers.get('X-Feed-Signature') ?? '' };
    calls.push(call);
    const status = answer(call);
    if (status === 0) {
      clock += 10_000;
      throw new TypeError(`cannot reach ${String(url)}`);
    }
    return new Response(null, { status });
  },
  pause: async (ms) => { pauses.push(ms); clock += ms; },
  now: () => clock,
  log: (line) => { lines.push(line); },
};

const put = (name: string, articles: unknown): string => {
  const file = path.join(root, name);
  fs.writeFileSync(file, JSON.stringify({ articles }));
  return file;
};
const notify = (before: IndexedArticle[], after: IndexedArticle[], subscribers?: Subscriber[]): Promise<void> => (
  run([put('before.json', before), put('after.json', after)], subscribers && JSON.stringify(subscribers), deps)
);
const to = ({ url }: Subscriber): Call[] => calls.filter((call) => call.url === url);

beforeEach(() => {
  root = makeRunDir();
  [calls, pauses, lines, clock] = [[], [], [], START];
  answer = () => 200;
});

afterEach(() => {
  removeRunDir(root);
});

describe('what changed (FR5.1)', () => {
  it('names new, changed and withdrawn articles, and no others', () => {
    const withdrawn = { status: 'withdrawn' };
    const before = [entry('same'), entry('edited'), entry('gone'), entry('gone-before', 'v1', withdrawn)];
    const after = [entry('same'), entry('edited', 'v2'), entry('gone', 'v2', withdrawn), entry('gone-before', 'v2', withdrawn), entry('new'), entry('never-seen', 'v1', withdrawn)];
    expect(feedChanges(before, after)).toEqual([
      { event: 'changed', id: 'edited', version: 'v2' },
      { event: 'withdrawn', id: 'gone', version: 'v2' },
      { event: 'changed', id: 'gone-before', version: 'v2' },
      { event: 'published', id: 'new', version: 'v1' },
    ]);
  });
});

describe('a notification', () => {
  it('holds only the event, the id and the version, with the time and a signature over both (FR5.2)', async () => {
    await notify([], [entry('a', 'v1', WITH_TEXT)], [TORGNY]);
    expect(calls).toHaveLength(1);
    const [{ url, init, timestamp, signature }] = calls;
    expect(url).toBe(TORGNY.url);
    expect(init).toMatchObject({ method: 'POST', redirect: 'manual', body: '{"event":"published","id":"a","version":"v1"}' });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(new Headers(init.headers).get('X-Feed-Source')).toBe('riksdagsmonitor');
    expect(timestamp).toBe(String(START / 1000));
    expect(signature).toBe(`sha256=${createHmac('sha256', SECRET).update(`${timestamp}.${String(init.body)}`).digest('hex')}`);
  });

  it('is tried three times, each with a new time and signature, and then logged (FR5.3)', async () => {
    answer = () => 500;
    await notify([], [entry('a')], [TORGNY]);
    expect(pauses).toEqual([2_000, 10_000]);
    expect(calls.map(({ timestamp }) => Number(timestamp) - START / 1000)).toEqual([0, 2, 12]);
    expect(new Set(calls.map(({ signature }) => signature)).size).toBe(3);
    expect(lines).toContain('Torgny: published a: answered 500, try 3 of 3');
    expect(lines.at(-1)).toBe('Torgny: 0 of 1 notifications delivered');
  });

  it('goes through on a later try', async () => {
    answer = () => [500, 0, 204][calls.length - 1];
    await notify([], [entry('a')], [TORGNY]);
    expect(calls).toHaveLength(3);
    expect(lines.at(-1)).toBe('Torgny: 1 of 1 notifications delivered');
  });

  it('that fails stops neither the next one nor another subscriber', async () => {
    answer = ({ url, init }) => (url === TORGNY.url && String(init.body).includes('"a"') ? 503 : 200);
    await notify([], [entry('a'), entry('b')], [TORGNY, OTHER]);
    expect(to(TORGNY)).toHaveLength(4);
    expect(to(OTHER)).toHaveLength(2);
    expect(lines).toEqual(expect.arrayContaining(['Torgny: 1 of 2 notifications delivered', 'Other: 2 of 2 notifications delivered']));
  });

  it('is not tried any more when the five minutes are nearly over (NFR4)', async () => {
    answer = () => 0;
    await notify([], Array.from({ length: 50 }, (_, index) => entry(String(index))), [TORGNY]);
    expect(clock - START).toBeLessThanOrEqual(285_000);
    expect(clock - START).toBeGreaterThan(200_000);
    expect(lines).toContain('Torgny: stopped, since the time for notifications is over');
    expect(lines.at(-1)).toBe('Torgny: 0 of 50 notifications delivered');
  });

  it('never puts a secret or an address in the log (NFR1)', async () => {
    answer = ({ url }) => (url === TORGNY.url ? 0 : 302);
    await notify([], [entry('a')], [TORGNY, OTHER]);
    expect(lines.length).toBeGreaterThan(6);
    expect(lines.join('\n')).not.toMatch(/example|https|not-a-real-secret/);
  });
});

describe('nothing is sent', () => {
  const after = [entry('a')];

  it.each<[string, string | undefined]>([['no secret', undefined], ['an empty one', ''], ['an empty list', '[]']])('with %s (FR5.4)', async (_name, text) => {
    await run([put('before.json', []), put('after.json', after)], text, deps);
    expect(calls).toEqual([]);
    expect(lines).toEqual(['No subscribers; nothing is sent.']);
  });

  it('without an earlier index, or with one that cannot be read (FR5.5)', async () => {
    const broken = path.join(root, 'broken.json');
    fs.writeFileSync(broken, '<html>');
    for (const before of [path.join(root, 'none.json'), broken, put('odd.json', 'x')]) {
      await run([before, put('after.json', after)], JSON.stringify([TORGNY]), deps);
    }
    expect(calls).toEqual([]);
    expect(lines).toEqual(Array(3).fill('No earlier index to compare with; nothing is sent.'));
  });

  it('when more than 50 articles differ (FR5.5)', async () => {
    const many = (version: string): IndexedArticle[] => Array.from({ length: 51 }, (_, index) => entry(String(index), version, WITH_TEXT));
    await notify(many('v1'), many('v2'), [TORGNY]);
    expect(calls).toEqual([]);
    expect(lines).toEqual(['51 articles differ, more than 50; nothing is sent, and readers find them in the index.']);
  });

  it('when the subscribers cannot be read, and only a warning says so', async () => {
    await run([put('before.json', []), put('after.json', after)], '{', deps);
    expect(calls).toEqual([]);
    expect(lines).toEqual(['::warning::No notifications: FEED_SUBSCRIBERS is not JSON']);
  });
});

describe('a change without a recorded reason (FR4.4)', () => {
  it('gives a warning that names the article, also without subscribers', async () => {
    await notify([entry('a', 'v1', WITH_TEXT)], [entry('a', 'v2', WITH_TEXT)]);
    expect(lines[0]).toMatch(/^::warning::.*\ba\b.*data\/article-changes\.json/);
  });

  it('is only an article with text whose list of reasons did not grow', () => {
    const before = [
      entry('reason', 'v1', WITH_TEXT), entry('withdrawn', 'v1', WITH_TEXT), entry('old'), entry('same', 'v1', WITH_TEXT),
      entry('second', 'v1', { ...WITH_TEXT, changes: 1 }), entry('older-index', 'v1', { ...WITH_TEXT, changes: undefined }),
    ];
    const after = [
      entry('reason', 'v2', { ...WITH_TEXT, changes: 1 }), entry('withdrawn', 'v2', { status: 'withdrawn' }), entry('old', 'v2'), entry('same', 'v1', WITH_TEXT),
      entry('second', 'v2', { ...WITH_TEXT, changes: 1 }), entry('older-index', 'v2', { ...WITH_TEXT, changes: 1 }), entry('new', 'v1', WITH_TEXT),
    ];
    expect(unexplained(before, after)).toEqual(['second']);
  });
});

describe('the subscribers (NFR1)', () => {
  it.each([
    ['{}', 'not a list'],
    ['[null]', 'no valid name'],
    [JSON.stringify([{ ...TORGNY, name: 'torgny.example' }]), 'no valid name'],
    [JSON.stringify([{ ...TORGNY, url: 'http://torgny.example' }]), 'no https address'],
    [JSON.stringify([{ ...TORGNY, secret: SECRET.slice(0, 31) }]), 'shorter than 32'],
  ])('are refused for %s, without showing a value', (text, reason) => {
    expect(() => parseSubscribers(text)).toThrow(reason);
    expect(() => parseSubscribers(text)).not.toThrow(/not-a-real-secret|example/);
  });
});
