/**
 * @module tests/supabase/notify/resend
 * @description The Resend fetch adapter (unit U7): the request shape and
 * bearer key, the 10-second timeout, one retry on 5xx, network errors and
 * timeouts, one retry on 429 after `Retry-After` (capped at 10 s), no retry
 * on other 4xx, and typed failures whose reason never carries
 * an email address (AC8.5.3).
 */

import { describe, expect, it, vi } from 'vitest';
import {
  RESEND_API_URL,
  SEND_TIMEOUT_MS,
  createResendPort,
  type EmailFetch,
} from '../../../supabase/functions/_shared/notify/resend.js';

const MESSAGE = {
  to: 'reader@example.org',
  subject: 'Weekly briefing',
  html: '<p>Hello</p>',
  text: 'Hello',
};

function reply(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function port(fetchFn: EmailFetch, timeoutMs?: number) {
  return createResendPort({
    apiKey: 're_test_key',
    from: 'Riksdagsmonitor <briefings@example.org>',
    fetch: fetchFn,
    sleep: async () => {},
    ...(timeoutMs ? { timeoutMs } : {}),
  });
}

describe('createResendPort', () => {
  it('posts the message to Resend with the bearer key and an idempotency key', async () => {
    const fetchFn = vi.fn<EmailFetch>(async () => reply(200, { id: 'em_1' }));
    const result = await port(fetchFn).send({ ...MESSAGE, idempotencyKey: 'briefing/issue-1/acct-1' });
    expect(result).toEqual({ ok: true, id: 'em_1', attempts: 1 });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(RESEND_API_URL);
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer re_test_key');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.headers['Idempotency-Key']).toBe('briefing/issue-1/acct-1');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(init.body)).toEqual({
      from: 'Riksdagsmonitor <briefings@example.org>',
      to: ['reader@example.org'],
      subject: 'Weekly briefing',
      html: '<p>Hello</p>',
      text: 'Hello',
    });
  });

  it('retries once after a 5xx answer', async () => {
    const fetchFn = vi
      .fn<EmailFetch>()
      .mockResolvedValueOnce(reply(503, { name: 'internal_server_error', message: 'busy' }))
      .mockResolvedValueOnce(reply(200, { id: 'em_2' }));
    expect(await port(fetchFn).send(MESSAGE)).toEqual({ ok: true, id: 'em_2', attempts: 2 });
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('retries a 429 once, waiting for Retry-After capped at 10 seconds', async () => {
    const limited = (retryAfter: string | null) => ({ ...reply(429, { name: 'rate_limit_exceeded', message: 'Too many requests' }), headers: { get: (name: string) => (name.toLowerCase() === 'retry-after' ? retryAfter : null) } });
    const run = async (retryAfter: string | null, second: ReturnType<typeof reply>) => {
      const sleep = vi.fn(async (_ms: number) => {});
      const fetchFn = vi.fn<EmailFetch>().mockResolvedValueOnce(limited(retryAfter)).mockResolvedValueOnce(second);
      const result = await createResendPort({ apiKey: 're_test_key', from: 'briefings@example.org', fetch: fetchFn, sleep, retryDelayMs: 1_000 }).send(MESSAGE);
      return { result, sleep, fetchFn };
    };

    const short = await run('3', reply(200, { id: 'em_3' }));
    expect(short.result).toEqual({ ok: true, id: 'em_3', attempts: 2 });
    expect(short.sleep).toHaveBeenCalledWith(3_000);

    expect((await run('60', reply(200, { id: 'em_4' }))).sleep).toHaveBeenCalledWith(10_000);
    expect((await run(null, reply(200, { id: 'em_5' }))).sleep).toHaveBeenCalledWith(1_000);
    expect((await run('soon', reply(200, { id: 'em_6' }))).sleep).toHaveBeenCalledWith(1_000);

    const twice = await run('1', limited('1'));
    expect(twice.fetchFn).toHaveBeenCalledTimes(2);
    expect(twice.result).toEqual({ ok: false, code: 'unavailable', status: 429, reason: 'rate_limit_exceeded: Too many requests', attempts: 2 });
  });

  it('gives up after one retry on network errors, as unavailable', async () => {
    const fetchFn = vi.fn<EmailFetch>(async () => {
      throw new TypeError('fetch failed');
    });
    const result = await port(fetchFn).send(MESSAGE);
    expect(result).toEqual({ ok: false, code: 'unavailable', status: 0, reason: 'fetch failed', attempts: 2 });
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('does not retry a 4xx answer, and keeps email addresses out of the reason', async () => {
    const fetchFn = vi.fn<EmailFetch>(async () =>
      reply(422, { name: 'validation_error', message: 'Invalid `to` field: reader@example.org is not allowed' }),
    );
    const result = await port(fetchFn).send(MESSAGE);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe('rejected');
    expect(result.status).toBe(422);
    expect(result.reason).toContain('validation_error');
    expect(result.reason).not.toContain('@');
    expect(result.reason).not.toContain('reader');
  });

  it('times out a send that does not answer, and retries it once', async () => {
    expect(SEND_TIMEOUT_MS).toBe(10_000);
    const fetchFn = vi.fn<EmailFetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        }),
    );
    const result = await port(fetchFn, 5).send(MESSAGE);
    expect(result).toEqual({ ok: false, code: 'timeout', status: 0, reason: 'no answer within 5 ms', attempts: 2 });
  });

  it('treats a 200 answer without an id as unavailable', async () => {
    const fetchFn = vi.fn<EmailFetch>(async () => reply(200, {}));
    const result = await port(fetchFn).send(MESSAGE);
    expect(result).toMatchObject({ ok: false, code: 'unavailable', status: 200 });
  });
});
