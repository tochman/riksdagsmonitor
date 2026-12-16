/**
 * @module scripts/newsroom/claude/gateway
 * @description `callClaude()`, the only way the newsroom calls Claude (W2).
 * For each logical call it counts the input (with a 30-second abort and at
 * most two retries), checks the job deadline, asks the budget guard to admit
 * the call, streams it under a 10-minute hard abort, settles the cost and
 * retries retryable failures at most twice, each retry admitted afresh. It
 * never throws past its caller: every outcome is a typed result (BR2.1 to
 * BR2.10, NFR2.1 to NFR2.3, NFR3.1). The SDK lives behind the small
 * {@link ClaudeClient} interface, built only by `client.ts`.
 */

import { randomUUID } from 'node:crypto';

import type { BudgetGuard, CallIdentity, Settlement } from '../budget/budget-guard.js';
import type { Clock } from '../shared/clock.js';
import type { CallKind, CallRecord, Effort, Outcome, StopReason } from '../shared/types.js';
import { CALL_KIND_LIMITS, CALL_TIMEOUT_MS, COUNT_TIMEOUT_MS, MAX_ATTEMPTS, MAX_BACKOFF_MS } from './limits.js';
import type { TokenUsage } from './prices.js';

/** A text block; callers mark shared parts as cacheable (BR2.5). */
export interface TextBlock {
  type: 'text';
  text: string;
  cache_control?: { type: 'ephemeral' };
}

/** One conversation turn. */
export interface MessageParam {
  role: 'user' | 'assistant';
  content: string | TextBlock[];
}

/** A JSON schema. The API wants every object closed, and gives required fields in the schema's order. */
type AnswerSchema = Readonly<Record<string, unknown>>;

/** What a caller sends: the prompt and the form of the answer; model and limits come from the kind. */
export interface ClaudeRequest {
  system?: string | TextBlock[];
  messages: MessageParam[];
  /** When set, the API itself sees to it that a finished answer is JSON of this form. */
  answerSchema?: AnswerSchema;
}

/** The form of the answer, as the API takes it. */
interface AnswerFormat {
  type: 'json_schema';
  schema: AnswerSchema;
}

/** The request body sent; no other field is ever set (NFR5.1, NFR5.2). */
export interface SendParams {
  model: string;
  max_tokens: number;
  system?: string | TextBlock[];
  messages: MessageParam[];
  thinking: { type: 'adaptive' };
  output_config: { effort: Effort; format?: AnswerFormat };
}

/** The token-count request body. */
export interface CountParams {
  model: string;
  system?: string | TextBlock[];
  messages: MessageParam[];
  output_config?: { format: AnswerFormat };
}

/** Usage as the API reports it. */
export interface ClaudeUsage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

/** The parts of a reply U1 reads. */
export interface ClaudeReply {
  content: ReadonlyArray<{ type: string; text?: string }>;
  stop_reason: string | null;
  usage: ClaudeUsage;
}

/** Options passed with every request. */
export interface CallOptions {
  signal: AbortSignal;
}

/** The small client interface the gateway uses; `client.ts` wraps the SDK in it. */
export interface ClaudeClient {
  countTokens(params: CountParams, options: CallOptions): Promise<{ input_tokens: number }>;
  stream(params: SendParams, options: CallOptions): { finalMessage(): Promise<ClaudeReply> };
}

/** An API failure reduced to status and error type; no message body, no headers (NFR4.1). */
export class ClaudeCallError extends Error {
  override name = 'ClaudeCallError';
  /** HTTP status, or undefined for a failure without a response status. */
  readonly status: number | undefined;
  readonly errorType: string;
  readonly retryAfterMs: number | undefined;

  constructor(fields: { status: number | undefined; errorType: string; retryAfterMs?: number }) {
    super(`Claude call failed: ${fields.status ?? '-'} ${fields.errorType}`);
    this.status = fields.status;
    this.errorType = fields.errorType;
    this.retryAfterMs = fields.retryAfterMs;
  }
}

/** The result of `callClaude`. */
export type CallResult =
  | { ok: true; reply: ClaudeReply; text: string; record: CallRecord }
  | { ok: false; outcome: Outcome; errorType?: string; record?: CallRecord };

/** What the gateway needs. */
export interface GatewayDeps {
  client: ClaudeClient;
  guard: BudgetGuard;
  clock: Clock;
  /** Uniform in [0, 1), for backoff jitter. */
  random?: () => number;
  newId?: () => string;
  /** The run's stop reason; a set reason blocks every call (BR3.3). */
  stopReason?: () => StopReason;
}

/** How an attempt ended, and whether it may be retried. */
interface Classified {
  settlement: Settlement;
  retryable: boolean;
  retryAfterMs?: number;
}

const RETRYABLE_STATUS = (status: number): boolean => status === 429 || status >= 500;
const RETRYABLE_TYPES = new Set(['timeout', 'connection_error', 'overloaded_error', 'api_error', 'rate_limit_error']);

/** The local 10-minute or 30-second abort fired. */
class LocalTimeout extends Error {
  override name = 'LocalTimeout';
}

function toTokenUsage(usage: ClaudeUsage): TokenUsage {
  return {
    inputTokens: usage.input_tokens,
    outputTokens: usage.output_tokens,
    cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
  };
}

/** Maps a thrown value to a settlement (BR1.4, BR1.7, BR2.3, BR2.4). */
function classifyError(error: unknown): Classified {
  if (error instanceof LocalTimeout) {
    return { settlement: { outcome: 'timeout', errorType: 'timeout', usage: 'unknown' }, retryable: true };
  }
  if (!(error instanceof ClaudeCallError)) {
    return { settlement: { outcome: 'api-error', errorType: 'unexpected-error', usage: 'unknown' }, retryable: false };
  }
  const { status, errorType } = error;
  if (status === 402 || errorType === 'billing_error') {
    return { settlement: { outcome: 'monthly-limit', errorType, usage: 'none' }, retryable: false };
  }
  if (status !== undefined) {
    // An HTTP error status arrives before any stream starts: nothing was generated.
    return { settlement: { outcome: 'api-error', errorType, usage: 'none' }, retryable: RETRYABLE_STATUS(status), retryAfterMs: error.retryAfterMs };
  }
  // No status: a lost connection or an error event mid-stream, so the usage is unknown.
  const outcome: Outcome = errorType === 'timeout' ? 'timeout' : 'api-error';
  return { settlement: { outcome, errorType, usage: 'unknown' }, retryable: RETRYABLE_TYPES.has(errorType) };
}

/** Maps a reply's stop reason to a settlement (BR2.4, BR2.6). */
function classifyReply(reply: ClaudeReply): Classified {
  const usage = toTokenUsage(reply.usage);
  switch (reply.stop_reason) {
    case 'end_turn':
      return { settlement: { outcome: 'ok', usage }, retryable: false };
    case 'max_tokens':
      return { settlement: { outcome: 'truncated', errorType: 'max_tokens', usage }, retryable: false };
    case 'refusal':
      return { settlement: { outcome: 'refusal', errorType: 'refusal', usage }, retryable: false };
    default:
      return { settlement: { outcome: 'api-error', errorType: `stop_reason:${reply.stop_reason ?? 'none'}`, usage }, retryable: false };
  }
}

/** The outcome a call gets when the run already has a stop reason. */
function stopOutcome(reason: StopReason): Outcome {
  if (reason === 'monthly-limit') return 'monthly-limit';
  if (reason === 'time-limit') return 'out-of-time';
  return 'refused-by-budget';
}

function replyText(reply: ClaudeReply): string {
  return reply.content.map((block) => (block.type === 'text' ? block.text ?? '' : '')).join('');
}

function failed(record: CallRecord): CallResult {
  return { ok: false, outcome: record.outcome, ...(record.errorType === undefined ? {} : { errorType: record.errorType }), record };
}

/** The newsroom's single gateway to Claude. */
export class ClaudeGateway {
  private readonly deps: GatewayDeps;
  private readonly random: () => number;
  private readonly newId: () => string;

  constructor(deps: GatewayDeps) {
    this.deps = deps;
    this.random = deps.random ?? Math.random;
    this.newId = deps.newId ?? randomUUID;
  }

  /**
   * Makes one Claude call of the given kind, with its retries. Returns the
   * reply, or a failure with its outcome and error type; never throws.
   */
  async callClaude(kind: CallKind, agent: string, articleId: string | undefined, request: ClaudeRequest): Promise<CallResult> {
    if (!Object.hasOwn(CALL_KIND_LIMITS, kind)) return { ok: false, outcome: 'api-error', errorType: 'unknown-kind' };
    const requestId = this.newId();
    const identity = (attempt: number): CallIdentity => ({
      callId: this.newId(), requestId, agent, kind, attempt, ...(articleId === undefined ? {} : { articleId }),
    });
    const { guard } = this.deps;
    const stop = this.deps.stopReason?.() ?? 'none';
    if (stop !== 'none') {
      return failed(await guard.recordRefusal({ ...identity(1), outcome: stopOutcome(stop), errorType: `stop-reason:${stop}` }));
    }
    const counted = await this.countInput(kind, request, identity(1));
    if (!counted.ok) return failed(counted.record);

    for (let attempt = 1; ; attempt += 1) {
      const admission = await guard.admit({ ...identity(attempt), countedInput: counted.inputTokens });
      if (!admission.admitted) return failed(admission.record);
      const { classified, reply } = await this.send(kind, request);
      const record = await guard.settle(admission.reservation, classified.settlement);
      if (reply && record.outcome === 'ok') return { ok: true, reply, text: replyText(reply), record };
      if (!classified.retryable || attempt >= MAX_ATTEMPTS) return failed(record);
      await this.deps.clock.sleep(this.backoff(attempt, classified.retryAfterMs));
    }
  }

  /** Counts the input; a failed count fails the call closed after two retries (BR2.9). */
  private async countInput(
    kind: CallKind,
    request: ClaudeRequest,
    identity: CallIdentity,
  ): Promise<{ ok: true; inputTokens: number } | { ok: false; record: CallRecord }> {
    const { guard, client, clock } = this.deps;
    const { format } = this.format(request);
    const params: CountParams = {
      model: CALL_KIND_LIMITS[kind].model, ...this.prompt(request), ...(format === undefined ? {} : { output_config: { format } }),
    };
    const refuse = async (outcome: Outcome, errorType?: string): Promise<{ ok: false; record: CallRecord }> => (
      { ok: false, record: await guard.recordRefusal({ ...identity, outcome, ...(errorType === undefined ? {} : { errorType }) }) }
    );
    for (let attempt = 1; ; attempt += 1) {
      if (!guard.hasTimeLeft(CALL_TIMEOUT_MS + COUNT_TIMEOUT_MS)) return refuse('out-of-time');
      let classified: Classified;
      try {
        const { input_tokens: inputTokens } = await this.withAbort(COUNT_TIMEOUT_MS, (signal) => client.countTokens(params, { signal }));
        return Number.isInteger(inputTokens) && inputTokens >= 0 ? { ok: true, inputTokens } : refuse('count-failed', 'invalid-count');
      } catch (error) {
        classified = classifyError(error);
      }
      if (!classified.retryable || attempt >= MAX_ATTEMPTS) return refuse('count-failed', classified.settlement.errorType);
      await clock.sleep(this.backoff(attempt, classified.retryAfterMs));
    }
  }

  /** Streams one attempt under the 10-minute hard abort (BR2.1, NFR2.2). */
  private async send(kind: CallKind, request: ClaudeRequest): Promise<{ classified: Classified; reply?: ClaudeReply }> {
    const limit = CALL_KIND_LIMITS[kind];
    const params: SendParams = {
      model: limit.model,
      max_tokens: limit.maxOutputTokens,
      ...this.prompt(request),
      thinking: { type: 'adaptive' },
      output_config: { effort: limit.effort, ...this.format(request) },
    };
    try {
      const reply = await this.withAbort(CALL_TIMEOUT_MS, (signal) => this.deps.client.stream(params, { signal }).finalMessage());
      return { classified: classifyReply(reply), reply };
    } catch (error) {
      return { classified: classifyError(error) };
    }
  }

  private prompt(request: ClaudeRequest): Pick<CountParams, 'system' | 'messages'> {
    return { ...(request.system === undefined ? {} : { system: request.system }), messages: request.messages };
  }

  private format({ answerSchema }: ClaudeRequest): { format?: AnswerFormat } {
    return answerSchema === undefined ? {} : { format: { type: 'json_schema', schema: answerSchema } };
  }

  /**
   * Runs `start` with an abort signal that fires after `ms` on the injected
   * clock, and rejects at that moment even if the work ignores the signal.
   */
  private async withAbort<T>(ms: number, start: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const controller = new AbortController();
    const { clock } = this.deps;
    let timer: ReturnType<Clock['setTimer']> | undefined;
    const expired = new Promise<never>((_resolve, reject) => {
      timer = clock.setTimer(() => {
        controller.abort();
        reject(new LocalTimeout());
      }, ms);
    });
    let work: Promise<T>;
    try {
      work = start(controller.signal);
    } catch (error) {
      work = Promise.reject(error);
    }
    // The work may reject after the abort has already decided the result.
    work.catch(() => undefined);
    try {
      return await Promise.race([work, expired]);
    } finally {
      if (timer) clock.clearTimer(timer);
    }
  }

  /** The wait before retry `retry` (1 or 2): about 4 s, then about 8 s (BR2.3). */
  private backoff(retry: number, retryAfterMs: number | undefined): number {
    if (retryAfterMs !== undefined) return Math.min(MAX_BACKOFF_MS, retryAfterMs);
    return Math.min(MAX_BACKOFF_MS, 2_000 * 2 ** retry) + Math.floor(this.random() * 1_000);
  }
}
