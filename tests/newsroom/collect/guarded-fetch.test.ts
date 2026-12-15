/**
 * @module tests/newsroom/collect/guarded-fetch.test
 * @description The process-wide guarded fetch (US-0207, U2: NFR4.6, NFR2.7,
 * NFR2.3; NFR-design review-02 R-10 and R-11). A fake underlying fetch is
 * passed in, so nothing reaches the network; `globalThis.fetch` is restored
 * after each test.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  RESPONSE_MAX_BYTES,
  RedirectRefused,
  ResponseTooLarge,
  createGuardedFetch,
  installGuardedFetch,
  type FetchFn,
} from '../../../scripts/newsroom/collect/guarded-fetch.js';
import { HostNotAllowed } from '../../../scripts/newsroom/collect/hosts.js';
import { withPhaseSignal } from '../../../scripts/newsroom/collect/phases.js';

const MCP = 'https://riksdag-regering-ai.onrender.com/mcp';
const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.useRealTimers();
});

/** A fake fetch that records its calls and answers with `respond`. */
function fakeFetch(respond: (input: string | URL | Request, init?: RequestInit) => Promise<Response>): { fn: FetchFn; calls: { input: string | URL | Request; init?: RequestInit }[] } {
  const calls: { input: string | URL | Request; init?: RequestInit }[] = [];
  const fn: FetchFn = (input, init) => {
    calls.push({ input, init });
    return respond(input, init);
  };
  return { fn, calls };
}

function ok(body = 'ok'): Promise<Response> {
  return Promise.resolve(new Response(body, { status: 200 }));
}

/** A fetch that never answers but rejects when its signal aborts, as real fetch does. */
function hanging(_input: string | URL | Request, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
  });
}

async function caught(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error as Error;
  }
  throw new Error('expected a rejection');
}

describe('host allow-list', () => {
  it('refuses http: and an unlisted host before the underlying fetch is called', async () => {
    const { fn, calls } = fakeFetch(() => ok());
    const guarded = createGuardedFetch(fn);
    await expect(guarded('http://riksdag-regering-ai.onrender.com/mcp')).rejects.toBeInstanceOf(HostNotAllowed);
    await expect(guarded('https://evil.example.org/x')).rejects.toBeInstanceOf(HostNotAllowed);
    await expect(guarded('not a url')).rejects.toBeInstanceOf(HostNotAllowed);
    expect(calls).toHaveLength(0);
  });

  it('keeps the refused host in a property, not in the message', async () => {
    const error = await caught(createGuardedFetch(fakeFetch(() => ok()).fn)('https://evil.example.org/x'));
    expect(error.message).toBe('host not allowed');
    expect((error as HostNotAllowed).host).toBe('evil.example.org');
  });

  it('accepts a string, a URL and a Request on the list', async () => {
    const { fn, calls } = fakeFetch(() => ok());
    const guarded = createGuardedFetch(fn);
    expect((await guarded(MCP)).status).toBe(200);
    expect((await guarded(new URL('https://api.riksbank.se/swea/v1/'))).status).toBe(200);
    expect((await guarded(new Request('https://www.imf.org/external/datamapper/api/v1/NGDP_RPCH/SWE'))).status).toBe(200);
    expect(calls).toHaveLength(3);
    expect(calls.every((call) => call.init?.redirect === 'manual')).toBe(true);
  });
});

describe('redirects (review-02 R-10)', () => {
  const redirect = (): Promise<Response> => Promise.resolve(new Response(null, { status: 302, headers: { location: 'https://evil.example.org/' } }));

  it('passes a 3xx through when the caller asked for manual redirects', async () => {
    const guarded = createGuardedFetch(fakeFetch(redirect).fn);
    const response = await guarded(new URL('https://api.riksbank.se/a'), { redirect: 'manual' });
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://evil.example.org/');
  });

  it('treats a 3xx as RedirectRefused otherwise', async () => {
    const guarded = createGuardedFetch(fakeFetch(redirect).fn);
    await expect(guarded(MCP, { method: 'POST' })).rejects.toBeInstanceOf(RedirectRefused);
  });
});

describe('body cap (NFR2.7)', () => {
  it('throws ResponseTooLarge while an endless body is read, with no declared length, and stops reading', async () => {
    const chunk = new Uint8Array(1024 * 1024);
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 1;
        controller.enqueue(chunk);
      },
    });
    const guarded = createGuardedFetch(fakeFetch(() => Promise.resolve(new Response(endless))).fn);
    await expect(guarded(MCP)).rejects.toBeInstanceOf(ResponseTooLarge);
    expect(sent).toBeLessThanOrEqual(8);
  });

  it('refuses at once when the declared length is over 5 MB', async () => {
    const declared = new Response('x', { headers: { 'content-length': String(RESPONSE_MAX_BYTES + 1) } });
    const guarded = createGuardedFetch(fakeFetch(() => Promise.resolve(declared)).fn);
    await expect(guarded(MCP)).rejects.toBeInstanceOf(ResponseTooLarge);
  });

  it('reads a body under the cap unchanged, keeping status and headers', async () => {
    const reply = new Response('{"result":{}}', { status: 201, headers: { 'content-type': 'application/json' } });
    const guarded = createGuardedFetch(fakeFetch(() => Promise.resolve(reply)).fn);
    const response = await guarded(MCP);
    expect(response.status).toBe(201);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(await response.text()).toBe('{"result":{}}');
  });
});

describe('phase signal (NFR2.3)', () => {
  it('aborts an in-flight request when the current phase signal fires', async () => {
    vi.useFakeTimers();
    const phase = new AbortController();
    const guarded = createGuardedFetch(hanging);
    const pending = withPhaseSignal(phase.signal, () => guarded(MCP));
    setTimeout(() => phase.abort(new DOMException('phase budget reached', 'AbortError')), 1_000);
    vi.advanceTimersByTime(1_000);
    const error = await caught(pending);
    expect(error.name).toBe('AbortError');
  });

  it('rejects at once a request started after the abort, without calling the underlying fetch', async () => {
    const phase = new AbortController();
    phase.abort(new DOMException('phase budget reached', 'AbortError'));
    const { fn, calls } = fakeFetch(() => ok());
    const error = await caught(withPhaseSignal(phase.signal, () => createGuardedFetch(fn)(MCP)));
    expect(error.name).toBe('AbortError');
    expect(calls).toHaveLength(0);
  });

  it('still honours the caller signal', async () => {
    const caller = new AbortController();
    const pending = createGuardedFetch(hanging)(MCP, { signal: caller.signal });
    caller.abort();
    expect((await caught(pending)).name).toBe('AbortError');
  });
});

describe('error messages (review-02 R-11)', () => {
  it('never hold a URL, a host or the words that trigger the MCP transport fallback', async () => {
    const big = new Uint8Array(RESPONSE_MAX_BYTES + 1);
    const redirect = new Response(null, { status: 301, headers: { location: 'https://x.example/' } });
    const errors = [
      await caught(createGuardedFetch(fakeFetch(() => ok()).fn)('https://evil.example.org/400')),
      await caught(createGuardedFetch(fakeFetch(() => ok()).fn)('http://riksdag-regering-ai.onrender.com/mcp')),
      await caught(createGuardedFetch(fakeFetch(() => Promise.resolve(redirect)).fn)(MCP)),
      await caught(createGuardedFetch(fakeFetch(() => Promise.resolve(new Response(big))).fn)(MCP)),
    ];
    for (const error of errors) {
      const message = error.message.toLowerCase();
      for (const word of ['http', 'onrender', 'example', '400', 'bad request', 'typeerror', 'not implemented']) {
        expect(message).not.toContain(word);
      }
    }
  });
});

describe('installGuardedFetch', () => {
  it('replaces globalThis.fetch for the process and returns a restore function', async () => {
    const { fn, calls } = fakeFetch(() => ok());
    const before = globalThis.fetch;
    const restore = installGuardedFetch({ underlying: fn });
    expect(globalThis.fetch).not.toBe(before);
    await expect(globalThis.fetch('https://evil.example.org/')).rejects.toBeInstanceOf(HostNotAllowed);
    expect((await globalThis.fetch(MCP)).status).toBe(200);
    expect(calls).toHaveLength(1);
    restore();
    expect(globalThis.fetch).toBe(before);
  });
});
