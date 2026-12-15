/**
 * @module tests/newsroom/claude/client
 * @description The single module that creates the SDK client: the API key
 * comes from the environment only, SDK retries are off, and SDK errors are
 * reduced to status and error type before they reach any log (U1 BR2.7,
 * NFR4.1, NFR4.2, NFR3.1). The SDK class is replaced by a fake; its real
 * error classes are kept, so the mapping is tested against them.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BudgetGuard } from '../../../scripts/newsroom/budget/budget-guard.js';
import { createGateway } from '../../../scripts/newsroom/claude/client.js';
import { type FileJournal, JOURNAL_FILE, openJournal } from '../../../scripts/newsroom/run-log/journal.js';
import { redactString, setRedactionSecret } from '../../../scripts/newsroom/run-log/redact.js';
import { RUN_LOG_FILE, type RunLog, openRunLog } from '../../../scripts/newsroom/run-log/run-log.js';
import { TestClock } from '../../../scripts/newsroom/shared/clock.js';
import type { RunLogRecord } from '../../../scripts/newsroom/shared/types.js';
import { FAKE_KEY, makePriceTable, makeRunDir, readJson, readText, removeRunDir } from '../helpers.js';

type Step = () => Promise<unknown>;

const sdk = vi.hoisted(() => ({
  constructed: [] as unknown[],
  countSteps: [] as Step[],
  finalSteps: [] as Step[],
  requestOptions: [] as unknown[],
}));

vi.mock('@anthropic-ai/sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@anthropic-ai/sdk')>();
  const okReply = {
    content: [{ type: 'text', text: 'ok' }],
    stop_reason: 'end_turn',
    usage: { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: null, cache_read_input_tokens: null },
  };
  class FakeAnthropic {
    readonly messages = {
      countTokens: (_params: unknown, options: unknown): Promise<unknown> => {
        sdk.requestOptions.push(options);
        return (sdk.countSteps.shift() ?? (() => Promise.resolve({ input_tokens: 100 })))();
      },
      stream: (_params: unknown, options: unknown): { finalMessage: () => Promise<unknown> } => {
        sdk.requestOptions.push(options);
        const step = sdk.finalSteps.shift() ?? (() => Promise.resolve(okReply));
        return { finalMessage: step };
      },
    };

    constructor(options: unknown) {
      sdk.constructed.push(options);
    }
  }
  return { ...actual, default: FakeAnthropic };
});

const sdkModule = await import('@anthropic-ai/sdk');

const REQUEST = { messages: [{ role: 'user' as const, content: 'Hej' }] };

let runDir: string;
let clock: TestClock;
let journal: FileJournal;
let log: RunLog;
let guard: BudgetGuard;

beforeEach(() => {
  sdk.constructed.length = 0;
  sdk.countSteps.length = 0;
  sdk.finalSteps.length = 0;
  sdk.requestOptions.length = 0;
  runDir = makeRunDir();
  clock = new TestClock();
  log = openRunLog({ runDir, job: 'collect', clock, runId: 'run-1', mode: 'scheduled' });
  journal = openJournal(runDir);
  guard = new BudgetGuard({ prices: makePriceTable(), journal, clock, deadline: log.deadline });
});

afterEach(() => {
  journal.close();
  removeRunDir(runDir);
  vi.unstubAllEnvs();
  setRedactionSecret(undefined);
});

function closeAndRead(): RunLogRecord {
  log.close();
  return readJson(runDir, RUN_LOG_FILE) as RunLogRecord;
}

describe('createGateway', () => {
  it('fails with "missing API key" before any client is created when the key is unset (BR2.7)', () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    expect(() => createGateway({ guard, clock })).toThrow('missing API key');
    expect(sdk.constructed).toEqual([]);
  });

  it('creates the SDK client with the key from the environment and SDK retries off (NFR3.1)', () => {
    vi.stubEnv('ANTHROPIC_API_KEY', FAKE_KEY);
    createGateway({ guard, clock });
    expect(sdk.constructed).toEqual([{ apiKey: FAKE_KEY, maxRetries: 0, timeout: 10 * 60 * 1000 }]);
  });

  it('hands the exact key to redaction, so a key without the sk-ant- prefix is redacted too', () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'plain-test-key-abcdef123456');
    createGateway({ guard, clock });
    expect(redactString('token plain-test-key-abcdef123456')).toBe('[redacted]');
  });

  it('passes the abort signal to the SDK and returns the reply', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', FAKE_KEY);
    const result = await createGateway({ guard, clock }).callClaude('translation', 'translation', 'a1', REQUEST);
    expect(result).toMatchObject({ ok: true, text: 'ok' });
    expect(sdk.requestOptions).toEqual([
      expect.objectContaining({ signal: expect.any(AbortSignal), timeout: 30_000 }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    ]);
  });
});

describe('SDK error mapping (NFR4.1)', () => {
  it('keeps only status and error type of an SDK error carrying the key, everywhere U1 writes', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', FAKE_KEY);
    const consoleSpies = [
      vi.spyOn(console, 'log').mockImplementation(() => undefined),
      vi.spyOn(console, 'error').mockImplementation(() => undefined),
    ];
    const headers = new Headers({ 'x-api-key': FAKE_KEY, 'request-id': 'req_1' });
    const body = { type: 'error', error: { type: 'authentication_error', message: `invalid x-api-key ${FAKE_KEY}` } };
    sdk.finalSteps.push(() => Promise.reject(sdkModule.APIError.generate(401, body, undefined, headers)));

    const result = await createGateway({ guard, clock }).callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'api-error', errorType: 'authentication_error' });
    const records = closeAndRead().callRecords;
    expect(records[0]).toMatchObject({ outcome: 'api-error', errorType: 'authentication_error', costMicros: 0 });
    expect(readText(runDir, RUN_LOG_FILE)).not.toContain(FAKE_KEY);
    expect(readText(runDir, JOURNAL_FILE)).not.toContain(FAKE_KEY);
    for (const spy of consoleSpies) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain(FAKE_KEY);
    }
  });

  it('reads retry-after from a 429 and retries through the budget', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', FAKE_KEY);
    const body = { type: 'error', error: { type: 'rate_limit_error', message: 'slow down' } };
    sdk.finalSteps.push(() => Promise.reject(sdkModule.APIError.generate(429, body, undefined, new Headers({ 'retry-after': '7' }))));
    const result = await clock.run(createGateway({ guard, clock }).callClaude('writer', 'writer', undefined, REQUEST));
    expect(result.ok).toBe(true);
    expect(clock.sleeps).toEqual([7_000]);
  });

  it('treats a mid-stream error event as unknown usage and retries an overloaded one', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', FAKE_KEY);
    const body = { type: 'error', error: { type: 'overloaded_error', message: 'busy' } };
    sdk.finalSteps.push(() => Promise.reject(new sdkModule.APIError(undefined, body, undefined, undefined, 'overloaded_error')));
    const result = await clock.run(createGateway({ guard, clock }).callClaude('writer', 'writer', undefined, REQUEST));
    expect(result.ok).toBe(true);
    const [overloaded] = closeAndRead().callRecords;
    expect(overloaded).toMatchObject({ outcome: 'api-error', errorType: 'overloaded_error' });
    expect(overloaded.costMicros).toBe(overloaded.reservedMicros);
  });

  it.each([
    ['a connection error', () => new sdkModule.APIConnectionError({ message: `lost ${FAKE_KEY}` }), 'connection_error'],
    ['a connection timeout', () => new sdkModule.APIConnectionTimeoutError(), 'timeout'],
    ['a user abort', () => new sdkModule.APIUserAbortError(), 'aborted'],
    ['a non-SDK error', () => new TypeError(`bad ${FAKE_KEY}`), 'unexpected-error'],
  ])('maps %s to error type %s on a failed count', async (_label, makeError, errorType) => {
    vi.stubEnv('ANTHROPIC_API_KEY', FAKE_KEY);
    sdk.countSteps.push(() => Promise.reject(makeError()), () => Promise.reject(makeError()), () => Promise.reject(makeError()));
    const result = await clock.run(createGateway({ guard, clock }).callClaude('writer', 'writer', undefined, REQUEST));
    expect(result).toMatchObject({ ok: false, outcome: 'count-failed', errorType });
  });

  it('maps a 402 billing_error to the monthly limit', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', FAKE_KEY);
    const body = { type: 'error', error: { type: 'billing_error', message: 'limit' } };
    sdk.finalSteps.push(() => Promise.reject(sdkModule.APIError.generate(402, body, undefined, new Headers())));
    const result = await createGateway({ guard, clock }).callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'monthly-limit', errorType: 'billing_error' });
  });

  it('ignores a retry-after that is not a number and backs off as usual', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', FAKE_KEY);
    const body = { type: 'error', error: { type: 'rate_limit_error', message: 'slow down' } };
    sdk.finalSteps.push(() => Promise.reject(sdkModule.APIError.generate(429, body, undefined, new Headers({ 'retry-after': 'soon' }))));
    const result = await clock.run(createGateway({ guard, clock, random: () => 0 }).callClaude('writer', 'writer', undefined, REQUEST));
    expect(result.ok).toBe(true);
    expect(clock.sleeps).toEqual([4_000]);
  });

  it('names a mid-stream error without a type api_error and retries it', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', FAKE_KEY);
    sdk.finalSteps.push(() => Promise.reject(new sdkModule.APIError(undefined, undefined, 'stream broke', undefined)));
    const result = await clock.run(createGateway({ guard, clock }).callClaude('writer', 'writer', undefined, REQUEST));
    expect(result.ok).toBe(true);
    expect(closeAndRead().callRecords[0]).toMatchObject({ outcome: 'api-error', errorType: 'api_error' });
  });

  it('keeps only the type of a non-text block and the text of text blocks', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', FAKE_KEY);
    sdk.finalSteps.push(() => Promise.resolve({
      content: [{ type: 'thinking', thinking: 'secret reasoning', signature: 'sig' }, { type: 'text', text: 'svar' }],
      stop_reason: 'end_turn',
      usage: { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
    }));
    const result = await createGateway({ guard, clock }).callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: true, text: 'svar', reply: { content: [{ type: 'thinking' }, { type: 'text', text: 'svar' }] } });
  });

  it('names an HTTP error without a type by its status', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', FAKE_KEY);
    sdk.finalSteps.push(() => Promise.reject(sdkModule.APIError.generate(418, undefined, 'teapot', new Headers())));
    const result = await createGateway({ guard, clock }).callClaude('writer', 'writer', undefined, REQUEST);
    expect(result).toMatchObject({ ok: false, outcome: 'api-error', errorType: 'http-418' });
  });
});
