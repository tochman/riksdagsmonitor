/**
 * @module supabase/functions/_shared/notify/resend
 * @description The `EmailPort` the Notifier sends through (unit U7) and its
 * adapter over Resend's REST API with plain `fetch` (`POST
 * https://api.resend.com/emails`, bearer `RESEND_API_KEY`): no SDK, so no
 * npm dependency, and the same code runs on Node (the GitHub Actions jobs)
 * and Deno.
 *
 * Each attempt has a 10-second timeout ({@link SEND_TIMEOUT_MS}). A 5xx
 * answer, a network error or a timeout is retried once. A 429 (rate
 * limited) is retried once too, after its `Retry-After` seconds, capped at
 * {@link MAX_RETRY_AFTER_MS}. Any other 4xx answer is not, because sending
 * it again cannot succeed. Every failure is typed
 * (`rejected`, `unavailable`, `timeout`) with the HTTP status and a short
 * reason for the logs, from which any email address is removed (AC8.5.3,
 * AC8.10.2 boundary). An optional idempotency key makes Resend drop a
 * duplicate of a send it already accepted, so a retry never sends twice.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

export const RESEND_API_URL = 'https://api.resend.com/emails';

/** How long one attempt may take before it is aborted. */
export const SEND_TIMEOUT_MS = 10_000;

/** Pause before the single retry. */
const RETRY_DELAY_MS = 1_000;

/** Longest wait a 429's `Retry-After` can ask for before the retry. */
export const MAX_RETRY_AFTER_MS = 10_000;

/** Longest reason kept for the logs. */
const MAX_REASON_LENGTH = 200;

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Sent as `Idempotency-Key`; Resend ignores a repeat of an accepted key. */
  idempotencyKey?: string;
}

export type SendFailureCode = 'rejected' | 'unavailable' | 'timeout';

export type SendResult =
  | { ok: true; id: string; attempts: number }
  | { ok: false; code: SendFailureCode; status: number; reason: string; attempts: number };

export interface EmailPort {
  send(message: EmailMessage): Promise<SendResult>;
}

/** The parts of `fetch` the adapter uses; Web `fetch` satisfies it. */
export type EmailFetch = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string; signal: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; headers?: { get(name: string): string | null } }>;

export interface ResendConfig {
  apiKey: string;
  /** The verified sender, for example `Riksdagsmonitor <briefings@example.org>`. */
  from: string;
  fetch: EmailFetch;
  timeoutMs?: number;
  retryDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

/** `retryAfterMs`: the wait a 429 asked for, when it gave a usable one. */
type Attempt = SendResult & { retry: boolean; retryAfterMs?: number };

/** `Retry-After` in whole seconds, as milliseconds capped at 10 s; `undefined` when absent or unreadable. */
function retryAfterMs(response: { headers?: { get(name: string): string | null } }): number | undefined {
  const raw = response.headers?.get('Retry-After')?.trim();
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  return Math.min(Number(raw) * 1_000, MAX_RETRY_AFTER_MS);
}

const EMAIL_PATTERN = /[^\s<>"'`(),;:]+@[^\s<>"'`(),;:]+/g;

/** A log-safe reason: email addresses removed, one line, at most 200 characters. */
export function safeReason(raw: string): string {
  return raw.replace(EMAIL_PATTERN, '[address]').replace(/\s+/g, ' ').trim().slice(0, MAX_REASON_LENGTH);
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Resend answers errors as `{ name, message }`. */
async function errorReason(response: { json(): Promise<unknown> }, status: number): Promise<string> {
  try {
    const body = (await response.json()) as { name?: unknown; message?: unknown } | null;
    const parts = [body?.name, body?.message].filter((part): part is string => typeof part === 'string' && part !== '');
    if (parts.length > 0) return safeReason(parts.join(': '));
  } catch {
    // An unreadable error body still has its status.
  }
  return `HTTP ${status}`;
}

async function readId(response: { json(): Promise<unknown> }): Promise<string | null> {
  try {
    const body = (await response.json()) as { id?: unknown } | null;
    return typeof body?.id === 'string' && body.id !== '' ? body.id : null;
  } catch {
    return null;
  }
}

export function createResendPort(config: ResendConfig): EmailPort {
  const timeoutMs = config.timeoutMs ?? SEND_TIMEOUT_MS;
  const retryDelayMs = config.retryDelayMs ?? RETRY_DELAY_MS;
  const sleep = config.sleep ?? defaultSleep;

  const attempt = async (message: EmailMessage, attempts: number): Promise<Attempt> => {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    };
    if (message.idempotencyKey) headers['Idempotency-Key'] = message.idempotencyKey;
    const body = JSON.stringify({ from: config.from, to: [message.to], subject: message.subject, html: message.html, text: message.text });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await config.fetch(RESEND_API_URL, { method: 'POST', headers, body, signal: controller.signal });
      if (response.ok) {
        const id = await readId(response);
        // Accepted without an id: never retried, which could send twice.
        if (id) return { ok: true, id, attempts, retry: false };
        return { ok: false, code: 'unavailable', status: response.status, reason: 'answer without an id', attempts, retry: false };
      }
      const reason = await errorReason(response, response.status);
      if (response.status === 429) {
        return { ok: false, code: 'unavailable', status: 429, reason, attempts, retry: true, retryAfterMs: retryAfterMs(response) };
      }
      if (response.status >= 500) return { ok: false, code: 'unavailable', status: response.status, reason, attempts, retry: true };
      return { ok: false, code: 'rejected', status: response.status, reason, attempts, retry: false };
    } catch (error) {
      if (controller.signal.aborted) {
        return { ok: false, code: 'timeout', status: 0, reason: `no answer within ${timeoutMs} ms`, attempts, retry: true };
      }
      const reason = safeReason(error instanceof Error ? error.message : String(error));
      return { ok: false, code: 'unavailable', status: 0, reason, attempts, retry: true };
    } finally {
      clearTimeout(timer);
    }
  };

  return {
    async send(message) {
      let result = await attempt(message, 1);
      if (!result.ok && result.retry) {
        await sleep(result.retryAfterMs ?? retryDelayMs);
        result = await attempt(message, 2);
      }
      const { retry: _retry, retryAfterMs: _retryAfterMs, ...sendResult } = result;
      return sendResult;
    },
  };
}
