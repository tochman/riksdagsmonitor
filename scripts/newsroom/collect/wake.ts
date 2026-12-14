/**
 * @module scripts/newsroom/collect/wake
 * @description Wakes the MCP server, which sleeps when idle (US-0207, U2:
 * BR3.1, NFR3.2). It sends a hand-built JSON-RPC `tools/list` request, up to
 * 6 tries of at most 30 seconds each, 20 seconds apart, on the injected
 * clock. A try succeeds when the reply, JSON or SSE, holds a `result.tools`
 * list. The worst case is 6 x 30 + 5 x 20 = 280 seconds, the wake budget.
 */

import type { Clock, TimerHandle } from '../shared/clock.js';
import type { FetchFn } from './guarded-fetch.js';

/** Tries before the server counts as unavailable. */
export const WAKE_TRIES = 6;
/** The longest one try may take. */
export const WAKE_TRY_TIMEOUT_MS = 30_000;
/** The wait between tries. */
export const WAKE_GAP_MS = 20_000;

/** How the wake ended. */
export interface WakeResult {
  ok: boolean;
  tries: number;
}

const PROBE = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });

function holdsToolsList(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const result = (value as { result?: unknown }).result;
  return typeof result === 'object' && result !== null && Array.isArray((result as { tools?: unknown }).tools);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** True when a JSON or SSE reply body holds `result.tools`. */
export function replyHoldsTools(body: string): boolean {
  if (holdsToolsList(parseJson(body))) return true;
  return body
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .some((line) => holdsToolsList(parseJson(line.slice('data:'.length).trim())));
}

async function tryOnce(fetchFn: FetchFn, url: string, clock: Clock): Promise<boolean> {
  const controller = new AbortController();
  let timer: TimerHandle | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = clock.setTimer(() => {
      controller.abort(new DOMException('wake try timed out', 'AbortError'));
      resolve(false);
    }, WAKE_TRY_TIMEOUT_MS);
  });
  const attempt = (async (): Promise<boolean> => {
    const response = await fetchFn(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: PROBE,
      signal: controller.signal,
    });
    if (!response.ok) return false;
    return replyHoldsTools(await response.text());
  })().catch(() => false);
  try {
    return await Promise.race([attempt, timeout]);
  } finally {
    if (timer !== undefined) clock.clearTimer(timer);
  }
}

/** Wakes the server at `url`; returns whether it answered and after how many tries. */
export async function wakeMcp(fetchFn: FetchFn, url: string, clock: Clock): Promise<WakeResult> {
  for (let tries = 1; tries <= WAKE_TRIES; tries += 1) {
    if (await tryOnce(fetchFn, url, clock)) return { ok: true, tries };
    if (tries < WAKE_TRIES) await clock.sleep(WAKE_GAP_MS);
  }
  return { ok: false, tries: WAKE_TRIES };
}
