/**
 * @module scripts/notify-article-feed
 * @description Tells other publications which articles a deploy published,
 * changed or withdrew, and warns about a change without a recorded reason
 * (US-0210). The deploy job runs it with plain Node and without `npm ci`, so
 * it imports nothing but Node's own modules.
 *
 *   node scripts/notify-article-feed.ts <index before> <index after>
 *
 * `FEED_SUBSCRIBERS` is a JSON list of `{ "name", "url", "secret" }`; without
 * it nothing is sent. A notification is a POST of `{ event, id, version }` and
 * never holds the article. Its signature is the hex HMAC SHA-256 of
 * `<timestamp>.<body>` with the subscriber's secret. The feed is the source of
 * truth, so nothing here fails the deploy.
 */

import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

/** An entry of the feed's index, as far as it matters here. */
export interface IndexedArticle {
  id: string;
  version: string;
  status: string;
  hasBody?: { en: boolean; sv: boolean };
  /** How many corrections and withdrawals are recorded. */
  changes?: number;
}

interface Notification {
  event: 'published' | 'changed' | 'withdrawn';
  id: string;
  version: string;
}

export interface Subscriber {
  name: string;
  url: string;
  secret: string;
}

/** What tests replace. */
export interface Deps {
  send: typeof fetch;
  pause: (ms: number) => Promise<unknown>;
  now: () => number;
  log: (line: string) => void;
}

/** The waits before the second and the third try. */
const PAUSES = [2_000, 10_000];
const TIMEOUT_MS = 10_000;
/** No try starts later than this, so that all of it ends within the five minutes of the deploy step. */
const MAX_TIME_MS = 270_000;
/** More changes than this come from a change of the feed itself; a reader finds them in the index. */
const MAX_NOTIFICATIONS = 50;
const MIN_SECRET_CHARS = 32;

/** What differs between two indexes. An article that was withdrawn before it was ever listed is not news. */
export function feedChanges(before: readonly IndexedArticle[], after: readonly IndexedArticle[]): Notification[] {
  const earlier = new Map(before.map((article) => [article.id, article]));
  return after.flatMap(({ id, version, status }): Notification[] => {
    const old = earlier.get(id);
    if (old?.version === version) return [];
    if (status === 'withdrawn') return old === undefined ? [] : [{ event: old.status === 'withdrawn' ? 'changed' : 'withdrawn', id, version }];
    return [{ event: old === undefined ? 'published' : 'changed', id, version }];
  });
}

/** The articles with text that changed although no new reason was recorded (FR4.4). */
export function unexplained(before: readonly IndexedArticle[], after: readonly IndexedArticle[]): string[] {
  const earlier = new Map(before.map((article) => [article.id, article]));
  return after.filter(({ id, version, status, hasBody, changes = 0 }) => {
    const old = earlier.get(id);
    const hasText = hasBody?.en === true || hasBody?.sv === true;
    return old !== undefined && old.version !== version && status !== 'withdrawn' && hasText && changes <= (old.changes ?? 0);
  }).map(({ id }) => id);
}

/** Reads the subscribers; throws without naming a value, since it holds secrets. */
export function parseSubscribers(text: string | undefined): Subscriber[] {
  if (text === undefined || text.trim() === '') return [];
  let list: unknown;
  try {
    list = JSON.parse(text);
  } catch {
    throw new Error('FEED_SUBSCRIBERS is not JSON');
  }
  if (!Array.isArray(list)) throw new Error('FEED_SUBSCRIBERS is not a list');
  return (list as (Partial<Subscriber> | null)[]).map((item, index) => {
    const { name, url, secret } = item ?? {};
    // The name is logged. Without dots and slashes it cannot be an address.
    if (typeof name !== 'string' || !/^[\w -]{1,50}$/.test(name)) throw new Error(`subscriber ${index + 1} has no valid name`);
    if (typeof url !== 'string' || !URL.canParse(url) || new URL(url).protocol !== 'https:') throw new Error(`subscriber ${index + 1} has no https address`);
    if (typeof secret !== 'string' || secret.length < MIN_SECRET_CHARS) throw new Error(`subscriber ${index + 1} has a secret shorter than ${MIN_SECRET_CHARS} characters`);
    return { name, url, secret };
  });
}

/** Sends a notification once; returns what went wrong, or undefined when it was accepted. */
async function post({ url, secret }: Subscriber, body: string, { send, now }: Deps): Promise<string | undefined> {
  const timestamp = String(Math.floor(now() / 1000));
  const signature = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  try {
    const response = await send(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Feed-Source': 'riksdagsmonitor',
        'X-Feed-Timestamp': timestamp,
        'X-Feed-Signature': `sha256=${signature}`,
      },
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok ? undefined : `answered ${response.status}`;
  } catch (error) {
    // The message can hold the address, which is the subscriber's own business.
    return `could not be reached (${error instanceof Error ? error.name : 'unknown error'})`;
  }
}

/** Sends one notification in up to three tries, each with its own time and signature. */
async function deliver(subscriber: Subscriber, notification: Notification, deadline: number, deps: Deps): Promise<'sent' | 'failed' | 'late'> {
  const body = JSON.stringify(notification);
  for (const [index, pause] of [0, ...PAUSES].entries()) {
    if (deps.now() + pause > deadline) return 'late';
    if (pause > 0) await deps.pause(pause);
    const problem = await post(subscriber, body, deps);
    if (problem === undefined) return 'sent';
    deps.log(`${subscriber.name}: ${notification.event} ${notification.id}: ${problem}, try ${index + 1} of ${PAUSES.length + 1}`);
  }
  return 'failed';
}

async function notifyOne(subscriber: Subscriber, notifications: readonly Notification[], deadline: number, deps: Deps): Promise<void> {
  let sent = 0;
  for (const notification of notifications) {
    const result = await deliver(subscriber, notification, deadline, deps);
    if (result === 'late') {
      deps.log(`${subscriber.name}: stopped, since the time for notifications is over`);
      break;
    }
    if (result === 'sent') sent += 1;
  }
  deps.log(`${subscriber.name}: ${sent} of ${notifications.length} notifications delivered`);
}

/** Reads an index, or undefined when there was none, as before the first deploy with a feed. */
function readIndex(file: string): IndexedArticle[] | undefined {
  try {
    const { articles } = JSON.parse(fs.readFileSync(file, 'utf8')) as { articles?: IndexedArticle[] };
    return Array.isArray(articles) ? articles : undefined;
  } catch {
    return undefined;
  }
}

/** Compares the two indexes, warns, and notifies every subscriber. It never throws for a subscriber's sake. */
export async function run([before = '', after = '']: readonly string[], subscribers: string | undefined, deps: Deps): Promise<void> {
  const deadline = deps.now() + MAX_TIME_MS;
  const [old, current] = [readIndex(before), readIndex(after)];
  if (old === undefined || current === undefined) return deps.log('No earlier index to compare with; nothing is sent.');

  const notifications = feedChanges(old, current);
  if (notifications.length > MAX_NOTIFICATIONS) {
    return deps.log(`${notifications.length} articles differ, more than ${MAX_NOTIFICATIONS}; nothing is sent, and readers find them in the index.`);
  }
  for (const id of unexplained(old, current)) {
    deps.log(`::warning::The published article ${id} changed, and no new reason is recorded in data/article-changes.json.`);
  }

  let list: Subscriber[];
  try {
    list = parseSubscribers(subscribers);
  } catch (error) {
    return deps.log(`::warning::No notifications: ${error instanceof Error ? error.message : 'unknown error'}`);
  }
  if (list.length === 0) return deps.log('No subscribers; nothing is sent.');
  await Promise.all(list.map((subscriber) => notifyOne(subscriber, notifications, deadline, deps)));
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await run(process.argv.slice(2), process.env.FEED_SUBSCRIBERS, { send: fetch, pause: wait, now: Date.now, log: (line) => console.log(line) });
}
