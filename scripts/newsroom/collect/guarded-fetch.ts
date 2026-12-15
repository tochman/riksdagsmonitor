/**
 * @module scripts/newsroom/collect/guarded-fetch
 * @description The process-wide fetch of the collect job (US-0207, U2:
 * NFR4.6, NFR2.7, NFR2.3; NFR-design review-02 R-10 and R-11). It is
 * installed on `globalThis.fetch` before any client is built, so the
 * existing MCP, IMF, SCB and Riksbank clients go through it unchanged. It:
 *
 * - refuses any address that is not `https:` on an allowed host;
 * - never follows a redirect: a 3xx is passed back only when the caller asked
 *   for manual redirects (the Riksbank client checks each hop itself), and is
 *   a {@link RedirectRefused} error otherwise;
 * - caps every body at 5 MB, by its declared length and while it reads the
 *   body for the caller;
 * - aborts with the current phase signal, and still honours the caller's.
 *
 * Error messages are fixed and hold no address, host or HTTP wording, so the
 * MCP transport never mistakes one for a reason to retry over Node's own
 * `https`, which would bypass this guard.
 */

import { ALLOWED_HOSTS, checkUrlAllowed } from './hosts.js';
import { currentPhaseSignal } from './phases.js';

/** The fetch signature collect uses and replaces. */
export type FetchFn = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A response body may hold at most this many bytes (NFR2.7). */
export const RESPONSE_MAX_BYTES = 5 * 1024 * 1024;

/** A body was over {@link RESPONSE_MAX_BYTES}. */
export class ResponseTooLarge extends Error {
  override name = 'ResponseTooLarge';
  constructor() {
    super('response too large');
  }
}

/** A redirect came back to a caller that did not ask for manual redirects. */
export class RedirectRefused extends Error {
  override name = 'RedirectRefused';
  constructor() {
    super('redirect refused');
  }
}

function addressOf(input: string | URL | Request): string | URL {
  return input instanceof Request ? input.url : input;
}

function callerSignal(input: string | URL | Request, init?: RequestInit): AbortSignal | undefined {
  return init?.signal ?? (input instanceof Request ? input.signal : undefined);
}

function asksManualRedirects(input: string | URL | Request, init?: RequestInit): boolean {
  return (init?.redirect ?? (input instanceof Request ? input.redirect : undefined)) === 'manual';
}

function combined(signals: readonly (AbortSignal | undefined)[]): AbortSignal | undefined {
  const present = signals.filter((signal): signal is AbortSignal => signal !== undefined);
  if (present.length === 0) return undefined;
  return present.length === 1 ? present[0] : AbortSignal.any(present);
}

/** Rejects as soon as `signal` aborts, whether or not `promise` listens to it. */
function raceAbort<T>(promise: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (signal === undefined) return promise;
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

async function discard(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    // The body is dropped either way.
  }
}

/**
 * Reads the body, counting bytes, and throws ResponseTooLarge past the cap.
 * The body is read here rather than streamed to the caller so the error
 * reaches the caller as itself in every runtime; a runtime may wrap an error
 * raised inside a body stream into its own reading error.
 */
async function readCapped(body: ReadableStream<Uint8Array>): Promise<Uint8Array<ArrayBuffer>> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let count = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    count += value.byteLength;
    if (count > RESPONSE_MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new ResponseTooLarge();
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(count);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** A copy of `response` with its body read within the cap. */
async function capBody(response: Response, signal: AbortSignal | undefined): Promise<Response> {
  if (response.body === null || response.status < 200 || response.status > 599 || response.status === 204) return response;
  const bytes = await raceAbort(readCapped(response.body), signal);
  const capped = new Response(bytes, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
  Object.defineProperty(capped, 'url', { value: response.url });
  return capped;
}

function isRedirect(response: Response): boolean {
  return response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400);
}

/** Wraps `underlying` with the allow-list, redirect, size and abort rules. */
export function createGuardedFetch(underlying: FetchFn, allowList: readonly string[] = ALLOWED_HOSTS): FetchFn {
  return async (input, init) => {
    checkUrlAllowed(addressOf(input), allowList);
    const signal = combined([currentPhaseSignal(), callerSignal(input, init)]);
    if (signal?.aborted) throw signal.reason;
    const response = await raceAbort(underlying(input, { ...init, redirect: 'manual', ...(signal === undefined ? {} : { signal }) }), signal);
    if (isRedirect(response)) {
      if (asksManualRedirects(input, init)) return response;
      await discard(response);
      throw new RedirectRefused();
    }
    const declared = Number(response.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > RESPONSE_MAX_BYTES) {
      await discard(response);
      throw new ResponseTooLarge();
    }
    return capBody(response, signal);
  };
}

/** Options of {@link installGuardedFetch}. */
export interface InstallOptions {
  /** The fetch to wrap; the current `globalThis.fetch` by default. */
  underlying?: FetchFn;
  allowList?: readonly string[];
}

/**
 * Replaces `globalThis.fetch` with the guarded fetch for the whole process
 * and returns a function that puts the previous one back.
 */
export function installGuardedFetch(options: InstallOptions = {}): () => void {
  const previous = globalThis.fetch;
  const underlying: FetchFn = options.underlying ?? ((input, init) => previous(input, init));
  globalThis.fetch = createGuardedFetch(underlying, options.allowList);
  return () => {
    globalThis.fetch = previous;
  };
}
