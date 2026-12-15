/**
 * @module tests/newsroom/collect/wake.test
 * @description Waking the MCP server (US-0207, U2: BR3.1, NFR3.2): a
 * hand-built `tools/list` probe, a JSON or SSE reply, up to 6 tries 20
 * seconds apart on the injected clock.
 */

import { describe, expect, it } from 'vitest';

import type { FetchFn } from '../../../scripts/newsroom/collect/guarded-fetch.js';
import { WAKE_GAP_MS, WAKE_TRIES, WAKE_TRY_TIMEOUT_MS, wakeMcp } from '../../../scripts/newsroom/collect/wake.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';

const URL_ = 'https://riksdag-regering-ai.onrender.com/mcp';
const TOOLS = JSON.stringify({ jsonrpc: '2.0', id: 1, result: { tools: [{ name: 'search_dokument' }] } });

function scripted(replies: (() => Promise<Response>)[]): { fn: FetchFn; bodies: string[]; headers: Headers[] } {
  const bodies: string[] = [];
  const headers: Headers[] = [];
  let index = 0;
  const fn: FetchFn = (_input, init) => {
    bodies.push(String(init?.body));
    headers.push(new Headers(init?.headers));
    const reply = replies[Math.min(index, replies.length - 1)];
    index += 1;
    return reply();
  };
  return { fn, bodies, headers };
}

const fail = (): Promise<Response> => Promise.reject(new Error('connect ECONNREFUSED'));

describe('wakeMcp', () => {
  it('succeeds on a JSON reply holding result.tools, sending a tools/list probe', async () => {
    const clock = new TestClock();
    const { fn, bodies, headers } = scripted([() => Promise.resolve(new Response(TOOLS, { headers: { 'content-type': 'application/json' } }))]);
    expect(await clock.run(wakeMcp(fn, URL_, clock))).toEqual({ ok: true, tries: 1 });
    expect(JSON.parse(bodies[0])).toEqual({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
    expect(headers[0].get('content-type')).toBe('application/json');
    expect(headers[0].get('accept')).toBe('application/json, text/event-stream');
  });

  it('succeeds on an SSE reply with a data: line', async () => {
    const clock = new TestClock();
    const sse = `event: message\ndata: ${TOOLS}\n\n`;
    const { fn } = scripted([() => Promise.resolve(new Response(sse, { headers: { 'content-type': 'text/event-stream' } }))]);
    expect(await clock.run(wakeMcp(fn, URL_, clock))).toEqual({ ok: true, tries: 1 });
  });

  it('gives up after 6 failed tries with 20-second gaps', async () => {
    const clock = new TestClock();
    const { fn, bodies } = scripted([fail]);
    expect(await clock.run(wakeMcp(fn, URL_, clock))).toEqual({ ok: false, tries: WAKE_TRIES });
    expect(WAKE_TRIES).toBe(6);
    expect(bodies).toHaveLength(6);
    expect(clock.sleeps).toEqual([WAKE_GAP_MS, WAKE_GAP_MS, WAKE_GAP_MS, WAKE_GAP_MS, WAKE_GAP_MS]);
    expect(WAKE_GAP_MS).toBe(20_000);
  });

  it('goes on after a success on try 3', async () => {
    const clock = new TestClock();
    const good = (): Promise<Response> => Promise.resolve(new Response(TOOLS));
    const notReady = (): Promise<Response> => Promise.resolve(new Response('starting', { status: 503 }));
    const { fn, bodies } = scripted([fail, notReady, good]);
    expect(await clock.run(wakeMcp(fn, URL_, clock))).toEqual({ ok: true, tries: 3 });
    expect(bodies).toHaveLength(3);
  });

  it('cuts a try that hangs at 30 seconds and counts it as failed', async () => {
    const clock = new TestClock();
    const start = clock.now();
    const hang = (): Promise<Response> => new Promise(() => undefined);
    const { fn } = scripted([hang]);
    expect(await clock.run(wakeMcp(fn, URL_, clock))).toEqual({ ok: false, tries: 6 });
    expect(clock.now() - start).toBe(6 * WAKE_TRY_TIMEOUT_MS + 5 * WAKE_GAP_MS);
  });

  it('treats a reply without a tools list as a failed try', async () => {
    const clock = new TestClock();
    const { fn } = scripted([() => Promise.resolve(new Response('{"result":{"text":"MCP error"}}'))]);
    expect((await clock.run(wakeMcp(fn, URL_, clock))).ok).toBe(false);
  });
});
