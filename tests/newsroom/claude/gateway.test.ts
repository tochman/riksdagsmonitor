/**
 * @module tests/newsroom/claude/gateway
 * @description `callClaude`: count, deadline check, admission, stream with a
 * hard abort, retries and settlement, with a fake client and a fake clock
 * (U1 BR2.1 to BR2.6, BR2.9, BR2.10, BR3.3, NFR2.2, NFR2.3, NFR3.1, NFR4.1,
 * NFR5.1, NFR5.2, NFR7.3, NFR8.1).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BudgetGuard } from '../../../scripts/newsroom/budget/budget-guard.js';
import {
  type CallOptions,
  type ClaudeClient,
  type ClaudeReply,
  type ClaudeRequest,
  type CountParams,
  type SendParams,
  ClaudeCallError,
  ClaudeGateway,
} from '../../../scripts/newsroom/claude/gateway.js';
import { type FileJournal, JOURNAL_FILE, openJournal } from '../../../scripts/newsroom/run-log/journal.js';
import {
  RUN_LOG_ERROR_FILE,
  RUN_LOG_FILE,
  type RunLog,
  openRunLog,
  writeRunLogError,
} from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { CallKind, CallRecord, RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { FAKE_KEY, makeCallRecord, makePriceTable, makeRunDir, readJson, readText, removeRunDir } from '../helpers.js';

const MINUTE = 60 * 1000;

type Step<T> = (signal: AbortSignal) => Promise<T>;

class FakeClient implements ClaudeClient {
  readonly counted: CountParams[] = [];
  readonly sent: SendParams[] = [];
  countSteps: Array<Step<{ input_tokens: number }>> = [];
  streamSteps: Array<Step<ClaudeReply>> = [];
  defaultCount = 1_000;

  countTokens(params: CountParams, options: CallOptions): Promise<{ input_tokens: number }> {
    this.counted.push(params);
    const step = this.countSteps.shift();
    return step ? step(options.signal) : Promise.resolve({ input_tokens: this.defaultCount });
  }

  stream(params: SendParams, options: CallOptions): { finalMessage(): Promise<ClaudeReply> } {
    this.sent.push(params);
    const step = this.streamSteps.shift() ?? (() => Promise.resolve(reply()));
    return { finalMessage: () => step(options.signal) };
  }
}

function reply(stopReason = 'end_turn', outputTokens = 500): ClaudeReply {
  return {
    content: [{ type: 'thinking' }, { type: 'text', text: 'Hej ' }, { type: 'text', text: 'världen' }],
    stop_reason: stopReason,
    usage: { input_tokens: 1_000, output_tokens: outputTokens, cache_creation_input_tokens: null, cache_read_input_tokens: 0 },
  };
}

function failWith(status: number | undefined, errorType: string, retryAfterMs?: number): Step<never> {
  return () => Promise.reject(new ClaudeCallError({ status, errorType, retryAfterMs }));
}

/** A stream that never ends and ignores its abort signal. */
const neverEnds: Step<never> = () => new Promise<never>(() => undefined);

const REQUEST: ClaudeRequest = {
  system: [{ type: 'text', text: 'Role guide', cache_control: { type: 'ephemeral' } }],
  messages: [{ role: 'user', content: [{ type: 'text', text: 'Shared bundle', cache_control: { type: 'ephemeral' } }] }],
};

let runDir: string;
let clock: TestClock;
let client: FakeClient;
let journal: FileJournal;
let log: RunLog;
let guard: BudgetGuard;
let gateway: ClaudeGateway;

function setUp(priorRecords: CallRecord[] = []): void {
  log = openRunLog({ runDir, job: 'collect', clock, runId: 'run-1', mode: 'scheduled' });
  journal = openJournal(runDir);
  guard = new BudgetGuard({
    prices: makePriceTable(),
    journal,
    clock,
    deadline: log.deadline,
    priorRecords,
    onStop: (reason) => log.setStopReason(reason),
  });
  gateway = new ClaudeGateway({ client, guard, clock, random: () => 0, stopReason: () => log.stopReason });
}

function closeAndRead(): RunLogRecord {
  journal.close();
  log.close();
  return readJson(runDir, RUN_LOG_FILE) as RunLogRecord;
}

beforeEach(() => {
  runDir = makeRunDir();
  clock = new TestClock();
  client = new FakeClient();
  setUp();
});

afterEach(() => {
  removeRunDir(runDir);
});

describe('request shape (BR2.1, NFR5.1, NFR5.2, NFR7.3)', () => {
  const expected: Record<CallKind, { model: string; max_tokens: number; effort: string }> = {
    specialist: { model: 'claude-sonnet-5-5', max_tokens: 6_000, effort: 'medium' },
    writer: { model: 'claude-opus-5-5', max_tokens: 20_000, effort: 'medium' },
    'writer-repair': { model: 'claude-opus-5-5', max_tokens: 20_000, effort: 'medium' },
    translation: { model: 'claude-sonnet-5-5', max_tokens: 20_000, effort: 'low' },
    'translation-repair': { model: 'claude-sonnet-5-5', max_tokens: 20_000, effort: 'low' },
    'cold-review': { model: 'claude-sonnet-5-5', max_tokens: 6_000, effort: 'medium' },
    'source-review': { model: 'claude-sonnet-5-5', max_tokens: 8_000, effort: 'medium' },
    correction: { model: 'claude-opus-5-5', max_tokens: 8_000, effort: 'medium' },
    'weekly-review': { model: 'claude-sonnet-5-5', max_tokens: 8_000, effort: 'medium' },
  };

  for (const [kind, want] of Object.entries(expected) as Array<[CallKind, (typeof expected)[CallKind]]>) {
    it(`sends ${kind} with its model, max_tokens, effort and adaptive thinking, and nothing else`, async () => {
      const result = await gateway.callClaude(kind, kind, 'article-1', REQUEST);
      expect(result.ok).toBe(true);
      const [params] = client.sent;
      expect(Object.keys(params).sort()).toEqual(['max_tokens', 'messages', 'model', 'output_config', 'system', 'thinking']);
      expect(params).toMatchObject({ model: want.model, max_tokens: want.max_tokens, thinking: { type: 'adaptive' }, output_config: { effort: want.effort } });
      expect(params).not.toHaveProperty('inference_geo');
      expect(params).not.toHaveProperty('metadata');
      expect(params).not.toHaveProperty('fallbacks');
      expect(client.counted[0]).toEqual({ model: want.model, system: REQUEST.system, messages: REQUEST.messages });
    });
  }

  it('sends and counts the form of the answer when the caller gives one', async () => {
    const schema = { type: 'object', properties: {}, required: [], additionalProperties: false };
    const format = { type: 'json_schema', schema };
    await gateway.callClaude('specialist', 'specialist', undefined, { ...REQUEST, answerSchema: schema });
    expect(client.sent[0].output_config).toEqual({ effort: 'medium', format });
    expect(client.sent[0]).not.toHaveProperty('answerSchema');
    expect(client.counted[0]).toEqual({ model: 'claude-sonnet-5-5', system: REQUEST.system, messages: REQUEST.messages, output_config: { format } });
  });

  it('passes cache markers through unchanged and leaves out an absent system prompt (BR2.5)', async () => {
    await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(client.sent[0].system).toEqual(REQUEST.system);
    expect(client.sent[0].messages).toEqual(REQUEST.messages);
    await gateway.callClaude('writer', 'writer', undefined, { messages: REQUEST.messages });
    expect(client.sent[1]).not.toHaveProperty('system');
  });

  it('returns the reply text and an ok record with the actual cost', async () => {
    const result = await gateway.callClaude('specialist', 'specialist:votes', 'a1', REQUEST);
    expect(result).toMatchObject({ ok: true, text: 'Hej världen', record: { outcome: 'ok', articleId: 'a1', costMicros: 1_000 * 2 + 500 * 10 } });
  });

  it('refuses an unknown kind without sending', async () => {
    const result = await gateway.callClaude('poet' as CallKind, 'poet', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'api-error', errorType: 'unknown-kind' });
    expect(client.counted).toEqual([]);
  });
});

describe('input cap (BR2.2)', () => {
  it('fails with input-too-large and sends nothing when the margined count is over the cap', async () => {
    client.defaultCount = 35_000;
    const result = await gateway.callClaude('specialist', 'specialist:documents', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'input-too-large' });
    expect(client.sent).toEqual([]);
  });
});

describe('retries (BR2.3, BR2.4, NFR3.1)', () => {
  it('retries a 429 twice with waits of 4 s and 8 s, booking every attempt', async () => {
    client.streamSteps = [failWith(429, 'rate_limit_error'), failWith(429, 'rate_limit_error'), failWith(429, 'rate_limit_error')];
    const result = await clock.run(gateway.callClaude('writer', 'writer', undefined, REQUEST));
    expect(result).toMatchObject({ ok: false, outcome: 'api-error', errorType: 'rate_limit_error' });
    expect(client.sent).toHaveLength(3);
    expect(clock.sleeps).toEqual([4_000, 8_000]);
    const records = closeAndRead().callRecords;
    expect(records.map((record) => record.attempt)).toEqual([1, 2, 3]);
    expect(new Set(records.map((record) => record.callId)).size).toBe(3);
    expect(new Set(records.map((record) => record.requestId)).size).toBe(1);
  });

  it('adds up to 1 s of jitter to the backoff', async () => {
    gateway = new ClaudeGateway({ client, guard, clock, random: () => 0.5 });
    client.streamSteps = [failWith(529, 'overloaded_error')];
    const result = await clock.run(gateway.callClaude('writer', 'writer', undefined, REQUEST));
    expect(result.ok).toBe(true);
    expect(clock.sleeps).toEqual([4_500]);
  });

  it('honours retry-after on a 429, capped at 30 s', async () => {
    client.streamSteps = [failWith(429, 'rate_limit_error', 12_000), failWith(429, 'rate_limit_error', 90_000)];
    const result = await clock.run(gateway.callClaude('writer', 'writer', undefined, REQUEST));
    expect(result.ok).toBe(true);
    expect(clock.sleeps).toEqual([12_000, 30_000]);
  });

  it('retries a 5xx and a lost connection, booking the lost one at its whole reservation', async () => {
    client.streamSteps = [failWith(500, 'api_error'), failWith(undefined, 'connection_error')];
    const result = await clock.run(gateway.callClaude('writer', 'writer', undefined, REQUEST));
    expect(result.ok).toBe(true);
    const [serverError, lost] = closeAndRead().callRecords;
    expect(serverError.costMicros).toBe(0);
    expect(lost.costMicros).toBe(lost.reservedMicros);
  });

  it('does not retry a 400', async () => {
    client.streamSteps = [failWith(400, 'invalid_request_error')];
    const result = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'api-error', errorType: 'invalid_request_error' });
    expect(client.sent).toHaveLength(1);
  });

  it('treats a client that throws at once like any unknown error', async () => {
    client.stream = () => {
      throw new Error('constructor failed');
    };
    const result = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'api-error', errorType: 'unexpected-error' });
    expect(clock.pendingTimers).toBe(0);
  });

  it('does not retry an unknown error and records only a fixed type', async () => {
    client.streamSteps = [() => Promise.reject(new Error('socket hang up'))];
    const result = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'api-error', errorType: 'unexpected-error' });
    expect(client.sent).toHaveLength(1);
  });
});

describe('monthly limit (BR1.7)', () => {
  it('sets the monthly limit on a 402 billing_error, does not retry, and stops every later call', async () => {
    client.streamSteps = [failWith(402, 'billing_error')];
    const first = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(first).toMatchObject({ ok: false, outcome: 'monthly-limit', errorType: 'billing_error' });
    expect(client.sent).toHaveLength(1);
    expect(log.stopReason).toBe('monthly-limit');

    const second = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(second).toMatchObject({ ok: false, outcome: 'monthly-limit' });
    expect(client.sent).toHaveLength(1);
  });
});

describe('unusable replies (BR2.4, BR2.6)', () => {
  it.each([
    ['max_tokens', 'truncated', 'max_tokens'],
    ['refusal', 'refusal', 'refusal'],
    ['pause_turn', 'api-error', 'stop_reason:pause_turn'],
    ['tool_use', 'api-error', 'stop_reason:tool_use'],
  ])('treats stop_reason %s as %s, books its usage and does not retry', async (stopReason, outcome, errorType) => {
    client.streamSteps = [() => Promise.resolve(reply(stopReason, 16_000))];
    const result = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome, errorType, record: { costMicros: 1_000 * 4 + 16_000 * 20 } });
    expect(client.sent).toHaveLength(1);
  });
});

describe('hard time limits (NFR2.2, NFR2.3, BR2.9, BR2.10)', () => {
  it('aborts a stream that never ends at 10 minutes as a timeout and books its whole reservation', async () => {
    client.streamSteps = [neverEnds];
    const pending = gateway.callClaude('writer', 'writer', undefined, REQUEST);
    await clock.advance(10 * MINUTE - 1);
    expect(guard.reservedMicros).toBeGreaterThan(0);
    await clock.advance(1);
    const result = await clock.run(pending);
    expect(result.ok).toBe(true);
    const [timedOut] = closeAndRead().callRecords;
    expect(timedOut).toMatchObject({ outcome: 'timeout', errorType: 'timeout' });
    expect(timedOut.costMicros).toBe(timedOut.reservedMicros);
  });

  it('never lets a timeout followed by retries pass $5.00', async () => {
    // Each writer attempt reserves $0.32525: $4.10 + 2 booked timeouts leaves no room for a third.
    setUp([makeCallRecord({ costMicros: 4_100_000 })]);
    client.streamSteps = [neverEnds, neverEnds, neverEnds];
    const result = await clock.run(gateway.callClaude('writer', 'writer', undefined, REQUEST));
    expect(result).toMatchObject({ ok: false, outcome: 'refused-by-budget' });
    expect(client.sent).toHaveLength(2);
    expect(guard.spentMicros + guard.reservedMicros).toBeLessThanOrEqual(5_000_000);
  });

  it('aborts a count that never answers at 30 s, retries it twice, then fails count-failed without sending', async () => {
    client.countSteps = [neverEnds, neverEnds, neverEnds];
    const result = await clock.run(gateway.callClaude('writer', 'writer', undefined, REQUEST));
    expect(result).toMatchObject({ ok: false, outcome: 'count-failed', errorType: 'timeout' });
    expect(client.counted).toHaveLength(3);
    expect(clock.sleeps).toEqual([4_000, 8_000]);
    expect(client.sent).toEqual([]);
    expect(clock.now() - log.jobStart).toBe(3 * 30_000 + 12_000);
  });

  it('fails a count closed at once on a non-retryable error', async () => {
    client.countSteps = [failWith(400, 'invalid_request_error')];
    const result = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'count-failed', errorType: 'invalid_request_error' });
    expect(client.counted).toHaveLength(1);
  });

  it('fails a count that returns no usable number', async () => {
    client.countSteps = [() => Promise.resolve({ input_tokens: -1 })];
    const result = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'count-failed', errorType: 'invalid-count' });
  });

  it('checks the deadline before each count', async () => {
    clock.setNow(log.deadline - 10 * MINUTE - 29_999);
    const result = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'out-of-time' });
    expect(client.counted).toEqual([]);
    expect(log.stopReason).toBe('time-limit');
  });

  it('checks the deadline again before a retry is admitted', async () => {
    clock.setNow(log.deadline - 10 * MINUTE - 30_000);
    // The first attempt fails after a minute, so the retry would end after the deadline.
    client.streamSteps = [() => clock.sleep(MINUTE).then(() => Promise.reject(new ClaudeCallError({ status: 529, errorType: 'overloaded_error' })))];
    const result = await clock.run(gateway.callClaude('writer', 'writer', undefined, REQUEST));
    expect(result).toMatchObject({ ok: false, outcome: 'out-of-time' });
    expect(client.sent).toHaveLength(1);
  });
});

describe('stop reasons (BR3.3)', () => {
  it('makes no call once a stop reason is set', async () => {
    log.setStopReason('budget-too-small');
    const result = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'refused-by-budget', errorType: 'stop-reason:budget-too-small' });
    expect(client.counted).toEqual([]);
  });

  it('maps a time-limit stop to out-of-time', async () => {
    log.setStopReason('time-limit');
    const result = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'out-of-time' });
  });
});

describe('run log reasons (NFR8.1)', () => {
  it('leaves a one-line reason, an outcome plus an error type, for every failed call', async () => {
    client.streamSteps = [failWith(400, 'invalid_request_error'), () => Promise.resolve(reply('refusal'))];
    await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    client.defaultCount = 50_000;
    await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    const records = closeAndRead().callRecords;
    expect(records.map((record) => [record.outcome, record.errorType ?? null])).toEqual([
      ['api-error', 'invalid_request_error'],
      ['refusal', 'refusal'],
      ['input-too-large', null],
    ]);
    expect(records.every((record) => !('message' in record))).toBe(true);
  });
});

describe('secrets (NFR4.1, NFR4.2)', () => {
  it('keeps an error carrying the key out of the run log, journal, error file and console', async () => {
    const consoleSpies = [
      vi.spyOn(console, 'log').mockImplementation(() => undefined),
      vi.spyOn(console, 'error').mockImplementation(() => undefined),
      vi.spyOn(console, 'warn').mockImplementation(() => undefined),
    ];
    const leaky = Object.assign(new Error(`401 with x-api-key ${FAKE_KEY}`), { headers: { 'x-api-key': FAKE_KEY } });
    client.streamSteps = [() => Promise.reject(leaky)];
    const result = await gateway.callClaude('writer', 'writer', undefined, REQUEST);
    expect(result.ok).toBe(false);
    if (!result.ok) writeRunLogError(runDir, { job: 'analyse', at: '2026-12-14T06:00:00.000Z', errorType: result.errorType ?? 'none' });
    closeAndRead();

    for (const file of [RUN_LOG_FILE, JOURNAL_FILE, RUN_LOG_ERROR_FILE]) {
      expect(readText(runDir, file), file).not.toContain(FAKE_KEY);
    }
    expect(readJson(runDir, RUN_LOG_ERROR_FILE)).toEqual({ job: 'analyse', at: '2026-12-14T06:00:00.000Z', errorType: 'unexpected-error' });
    for (const spy of consoleSpies) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain(FAKE_KEY);
    }
  });

  it('keeps only status and error type from a ClaudeCallError', () => {
    const error = new ClaudeCallError({ status: 429, errorType: 'rate_limit_error', retryAfterMs: 1_000 });
    expect(error.message).toBe('Claude call failed: 429 rate_limit_error');
    expect(error.name).toBe('ClaudeCallError');
  });
});
