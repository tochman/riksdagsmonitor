/**
 * @module tests/article-feed/probe-headers
 * @description The check of the site's headers, against a fake site that
 * sends what `netlify.toml` says (US-0210: FR6).
 */

import fs from 'node:fs';

import { beforeEach, describe, expect, it } from 'vitest';

import { probeHeaders } from '../../scripts/probe-headers.js';

const BASE = 'https://draft.example';

/** The headers of each rule in `netlify.toml`, by path. */
const RULES = new Map(fs.readFileSync('netlify.toml', 'utf8').split('[[headers]]').slice(1).map((block) => [
  /for = "([^"]+)"/.exec(block)?.[1] ?? '',
  Object.fromEntries([...block.matchAll(/^ {4}([A-Za-z-]+) = "([^"]*)"$/gm)].map(([, name, value]) => [name, value])) as Record<string, string>,
]));

let page: Record<string, string>;
let feed: Record<string, string>;
let pauses: number[];
let lines: string[];

const site: typeof fetch = async (url) => {
  if (String(url) === `${BASE}/`) return new Response('', { headers: page });
  if (String(url) === `${BASE}/feed/v1/index.json`) return new Response('{}', { headers: { ...page, ...feed } });
  return new Response('', { status: 404 });
};
const probe = (send = site, base = BASE): Promise<boolean> => (
  probeHeaders(base, { send, pause: async (ms) => { pauses.push(ms); }, log: (line) => { lines.push(line); } })
);

beforeEach(() => {
  page = { ...RULES.get('/*') };
  feed = { ...RULES.get('/feed/*') };
  [pauses, lines] = [[], []];
});

describe('the check of the headers (FR6.2)', () => {
  it('passes for a site that sends what netlify.toml says', async () => {
    expect(await probe()).toBe(true);
    expect(await probe(site, `${BASE}/`)).toBe(true);
    expect(pauses).toEqual([]);
  });

  it('accepts a longer time for HTTPS, as Netlify itself may send', async () => {
    page['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload';
    expect(await probe()).toBe(true);
  });

  it.each(['Strict-Transport-Security', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy'])('fails and says so when %s is missing', async (name) => {
    delete page[name];
    expect(await probe()).toBe(false);
    expect(lines.at(-1)).toContain(`${name} is missing`);
  });

  it.each([
    ['Strict-Transport-Security', 'max-age=300'],
    ['X-Frame-Options', 'SAMEORIGIN'],
    ['Referrer-Policy', 'unsafe-url'],
  ])('fails and says so when %s has the wrong value', async (name, value) => {
    page[name] = value;
    expect(await probe()).toBe(false);
    expect(lines.at(-1)).toContain(`${name} is "${value}"`);
  });

  it('fails when a page on another site may not read the feed (FR6.3)', async () => {
    feed = {};
    expect(await probe()).toBe(false);
    expect(lines.at(-1)).toContain('/feed/v1/index.json: Access-Control-Allow-Origin is missing');
  });

  it('tries again before it fails, and passes when the site answers in time', async () => {
    let count = 0;
    const slow: typeof fetch = async (url, init) => {
      count += 1;
      if (count === 1) throw new TypeError('no connection');
      return count === 2 ? new Response('', { status: 503, headers: page }) : site(url, init);
    };
    expect(await probe(slow)).toBe(true);
    expect(pauses).toHaveLength(1);

    pauses = [];
    expect(await probe(async () => new Response('', { status: 503, headers: page }))).toBe(false);
    expect(pauses.length).toBeGreaterThanOrEqual(2);
    expect(lines.at(-1)).toContain('answered 503');
  });
});

describe('who may read what (FR6.3)', () => {
  it('opens only the feed to pages on other sites', () => {
    expect([...RULES].filter(([, headers]) => 'Access-Control-Allow-Origin' in headers)).toEqual([['/feed/*', { 'Access-Control-Allow-Origin': '*' }]]);
  });
});
