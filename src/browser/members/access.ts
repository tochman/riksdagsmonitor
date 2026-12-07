/**
 * @module Members/Access
 * @description The access result the dashboard gate reads (US-0405 U6,
 * MembersAccess, ADR-002). {@link accessFromStatus} maps the existing
 * `GET /api/subscription-status` answer ({@link fetchStatus}) to a typed
 * {@link AccessResult}:
 *
 * - `subscribed`: signed in and the server says the subscription is active
 *   (`active` or `trialing`, or a failed renewal still inside its paid
 *   period: the server's own `isActive` rule, read from its `active` flag);
 * - `no-subscription`: signed in and never subscribed (status `null`);
 * - `ended`: signed in with any other status;
 * - `signed-out`: the server answered `signedIn: false`;
 * - `unavailable`: a network error, a 503 or an unreadable answer. An error
 *   is never reported as `signed-out`.
 *
 * {@link readAccess} keeps the result in `sessionStorage` under
 * {@link ACCESS_CACHE_KEY} for 5 minutes, so moving between subscriber
 * dashboards makes no extra request. The cached value holds only the result
 * and a timestamp, never a token or an email; `unavailable` is never cached;
 * {@link clearAccessCache} removes it on sign-out in this tab. Up to 5
 * minutes of staleness after a change in another tab is accepted. With
 * `fresh: true` the cache is not read and the server is asked again (the
 * result is still cached): the gate does this on the return from sign-in,
 * so a cached `signed-out` never hides a new subscriber's dashboard
 * (US-0405 U5).
 *
 * This is a product gate on the interactive dashboards, not data
 * protection: the data stays public open data, and the server decides the
 * subscription status.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { defaultFetch, fetchStatus, type BillingFetch, type StatusView } from '../billing/api.js';

/** What the visitor may do on a subscriber dashboard. */
export type AccessResult = 'subscribed' | 'no-subscription' | 'ended' | 'signed-out' | 'unavailable';

/** The one `sessionStorage` key of the access cache. */
export const ACCESS_CACHE_KEY = 'rm.access.v1';
/** How long a cached result is used: 5 minutes. */
export const ACCESS_CACHE_TTL_MS = 5 * 60 * 1000;

const CACHEABLE: ReadonlySet<AccessResult> = new Set(['subscribed', 'no-subscription', 'ended', 'signed-out']);

/** Map a subscription-status answer to an access result. */
export function accessFromStatus(view: StatusView): AccessResult {
  switch (view.kind) {
    case 'unavailable':
      return 'unavailable';
    case 'signed_out':
      return 'signed-out';
    default:
      if (view.active) return 'subscribed';
      return view.status === null ? 'no-subscription' : 'ended';
  }
}

export interface AccessOptions {
  /** Where the cache lives; `sessionStorage` by default. */
  readonly storage?: Storage | null;
  /** The current time in milliseconds; `Date.now` by default. */
  readonly now?: () => number;
  /** Ignore a cached answer and ask the server (just after sign-in); the new answer is cached. */
  readonly fresh?: boolean;
}

function defaultStorage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    // Storage blocked (privacy settings): run without a cache.
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** The cached result when it is well formed and under 5 minutes old; otherwise `null`. */
function readCache(storage: Storage, now: number): AccessResult | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(storage.getItem(ACCESS_CACHE_KEY) ?? 'null');
  } catch {
    return null;
  }
  if (!isRecord(parsed) || typeof parsed.at !== 'number' || typeof parsed.result !== 'string') return null;
  const result = parsed.result as AccessResult;
  if (!CACHEABLE.has(result)) return null;
  const age = now - parsed.at;
  return age >= 0 && age < ACCESS_CACHE_TTL_MS ? result : null;
}

function writeCache(storage: Storage, result: AccessResult, now: number): void {
  try {
    storage.setItem(ACCESS_CACHE_KEY, JSON.stringify({ result, at: now }));
  } catch {
    // Storage full or blocked: the next page asks the server again.
  }
}

/**
 * The visitor's access result: from the cache when it is fresh, otherwise
 * from `GET /api/subscription-status`. With `fresh: true` the cache is
 * skipped and replaced. Never throws.
 */
export async function readAccess(fetchFn: BillingFetch = defaultFetch, options: AccessOptions = {}): Promise<AccessResult> {
  const storage = options.storage === undefined ? defaultStorage() : options.storage;
  const now = options.now ?? Date.now;
  if (storage) {
    const cached = options.fresh ? null : readCache(storage, now());
    if (cached) return cached;
    clearAccessCache(storage);
  }
  const result = accessFromStatus(await fetchStatus(fetchFn));
  if (storage && CACHEABLE.has(result)) writeCache(storage, result, now());
  return result;
}

/** Forget the cached result; call it when the visitor signs out in this tab. */
export function clearAccessCache(storage: Storage | null = defaultStorage()): void {
  try {
    storage?.removeItem(ACCESS_CACHE_KEY);
  } catch {
    // Storage blocked: there is nothing cached to clear.
  }
}
