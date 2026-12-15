/**
 * @module scripts/newsroom/claude/client
 * @description The single door to the Claude API (NFR1.1). This is the only
 * newsroom module that imports `@anthropic-ai/sdk` or reads
 * `ANTHROPIC_API_KEY`; ESLint and `single-door.test.ts` enforce that. It reads
 * the key once, hands it to redaction, builds the SDK client with its own
 * retries off, and maps every SDK error to `{ status, errorType }` before it
 * leaves this module, so no message body or header reaches a log (BR2.7,
 * NFR4.1).
 */

import Anthropic, { APIConnectionError, APIConnectionTimeoutError, APIError, APIUserAbortError } from '@anthropic-ai/sdk';

import type { BudgetGuard } from '../budget/budget-guard.js';
import { setRedactionSecret } from '../run-log/redact.js';
import type { Clock } from '../shared/clock.js';
import type { StopReason } from '../shared/types.js';
import { type ClaudeClient, type ClaudeReply, ClaudeCallError, ClaudeGateway } from './gateway.js';
import { CALL_TIMEOUT_MS, COUNT_TIMEOUT_MS } from './limits.js';

/** What a job passes to {@link createGateway}. */
export interface CreateGatewayOptions {
  guard: BudgetGuard;
  clock: Clock;
  stopReason?: () => StopReason;
  random?: () => number;
}

function retryAfterMs(headers: Headers | undefined): number | undefined {
  const value = headers?.get('retry-after');
  const seconds = value === null || value === undefined ? Number.NaN : Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : undefined;
}

/** Reduces any SDK failure to status and error type (NFR4.1). */
function toCallError(error: unknown): ClaudeCallError {
  if (error instanceof APIUserAbortError) return new ClaudeCallError({ status: undefined, errorType: 'aborted' });
  if (error instanceof APIConnectionTimeoutError) return new ClaudeCallError({ status: undefined, errorType: 'timeout' });
  if (error instanceof APIConnectionError) return new ClaudeCallError({ status: undefined, errorType: 'connection_error' });
  if (error instanceof APIError) {
    const status = typeof error.status === 'number' ? error.status : undefined;
    const errorType = error.type ?? (status === undefined ? 'api_error' : `http-${status}`);
    return new ClaudeCallError({ status, errorType, retryAfterMs: status === 429 ? retryAfterMs(error.headers) : undefined });
  }
  return new ClaudeCallError({ status: undefined, errorType: 'unexpected-error' });
}

/** Copies only the reply fields U1 reads. */
function toReply(message: Anthropic.Message): ClaudeReply {
  return {
    content: message.content.map((block) => (block.type === 'text' ? { type: 'text', text: block.text } : { type: block.type })),
    stop_reason: message.stop_reason,
    usage: {
      input_tokens: message.usage.input_tokens,
      output_tokens: message.usage.output_tokens,
      cache_creation_input_tokens: message.usage.cache_creation_input_tokens,
      cache_read_input_tokens: message.usage.cache_read_input_tokens,
    },
  };
}

/** Wraps the SDK client in the gateway's small interface. */
function wrapSdk(sdk: Anthropic): ClaudeClient {
  return {
    async countTokens(params, { signal }) {
      try {
        const counted = await sdk.messages.countTokens(params, { signal, timeout: COUNT_TIMEOUT_MS });
        return { input_tokens: counted.input_tokens };
      } catch (error) {
        throw toCallError(error);
      }
    },
    stream(params, { signal }) {
      return {
        async finalMessage() {
          try {
            return toReply(await sdk.messages.stream(params, { signal }).finalMessage());
          } catch (error) {
            throw toCallError(error);
          }
        },
      };
    },
  };
}

/**
 * Creates the newsroom's Claude gateway. Fails with "missing API key" before
 * any call when `ANTHROPIC_API_KEY` is unset (BR2.7).
 */
export function createGateway(options: CreateGatewayOptions): ClaudeGateway {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('missing API key');
  setRedactionSecret(apiKey);
  const sdk = new Anthropic({ apiKey, maxRetries: 0, timeout: CALL_TIMEOUT_MS });
  return new ClaudeGateway({ ...options, client: wrapSdk(sdk) });
}

/** Says that the gateway reaches the real Claude; only then may the articles be published. */
createGateway.origin = 'live' as const;
