/**
 * @module scripts/probe-headers
 * @description Checks that a deployed address sends the security headers of
 * `netlify.toml`, and that the article feed may be read from other sites
 * (US-0210: FR6). The deploy job runs it on the draft before publishing, with
 * plain Node and without `npm ci`, so it imports nothing but Node's own
 * modules. It exits with 1 and names what is missing or wrong.
 *
 *   node scripts/probe-headers.ts <base url>
 */

import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

/** What tests replace. */
interface Deps {
  send: typeof fetch;
  pause: (ms: number) => Promise<unknown>;
  log: (line: string) => void;
}

const MAX_TRIES = 5;
const PAUSE_MS = 10_000;
const TIMEOUT_MS = 30_000;
const ONE_YEAR_SECONDS = 31_536_000;

/** True for a whole year of HTTPS or more: Netlify may send a longer rule of its own. */
const isLongHttps = (value: string): boolean => Number(/\bmax-age=(\d+)/.exec(value)?.[1] ?? 0) >= ONE_YEAR_SECONDS;

/** The headers by path, each with the value of `netlify.toml` or a check of it. */
const EXPECTED: Record<string, Record<string, string | ((value: string) => boolean)>> = {
  '/': {
    'Strict-Transport-Security': isLongHttps,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  },
  '/feed/v1/index.json': { 'Access-Control-Allow-Origin': '*' },
};

/** What is wrong at one path; nothing when all is well. */
async function problemsAt(base: string, path: string, send: typeof fetch): Promise<string[]> {
  let response: Response;
  try {
    response = await send(`${base}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    await response.body?.cancel();
  } catch (error) {
    return [`${path}: could not be reached (${error instanceof Error ? error.name : 'unknown error'})`];
  }
  if (!response.ok) return [`${path}: answered ${response.status}`];
  return Object.entries(EXPECTED[path]).flatMap(([name, expected]) => {
    const value = response.headers.get(name);
    if (value === null) return [`${path}: ${name} is missing`];
    const right = typeof expected === 'string' ? value === expected : expected(value);
    return right ? [] : [`${path}: ${name} is "${value}"`];
  });
}

/** Checks every path, in a few tries since a new address may need a moment. */
export async function probeHeaders(address: string, { send, pause, log }: Deps): Promise<boolean> {
  const base = address.replace(/\/$/, '');
  let problems: string[] = [];
  for (let attempt = 1; attempt <= MAX_TRIES; attempt += 1) {
    if (attempt > 1) await pause(PAUSE_MS);
    problems = (await Promise.all(Object.keys(EXPECTED).map((path) => problemsAt(base, path, send)))).flat();
    if (problems.length === 0) {
      log(`✅ The security headers and the feed's header are sent by ${base}`);
      return true;
    }
    log(`⏳ Try ${attempt}/${MAX_TRIES}: ${problems.join('; ')}`);
  }
  log(`❌ ${base} does not send the headers of netlify.toml: ${problems.join('; ')}`);
  return false;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const address = process.argv[2] ?? '';
  if (!URL.canParse(address)) throw new Error('usage: node scripts/probe-headers.ts <base url>');
  if (!await probeHeaders(address, { send: fetch, pause: wait, log: (line) => console.log(line) })) process.exitCode = 1;
}
