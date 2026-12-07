/**
 * @file tests/public-pages/members-access.test.ts
 * @description The access result the dashboard gate reads (US-0405 U6,
 * ADR-002): the `GET /api/subscription-status` answer mapped to
 * `subscribed`, `no-subscription`, `ended`, `signed-out` or `unavailable`,
 * and the 5-minute `sessionStorage` cache in front of it. The answers are
 * the exact shapes `supabase/functions/_shared/billing/handlers.ts` sends.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BillingFetch } from '../../src/browser/billing/api.js';
import {
  ACCESS_CACHE_KEY,
  ACCESS_CACHE_TTL_MS,
  clearAccessCache,
  readAccess,
} from '../../src/browser/members/access.js';

interface Reply {
  status: number;
  body?: unknown;
}

const STATUS_URL = '/api/subscription-status';
const NOW = new Date('2026-12-07T10:00:00Z');

/** A signed-in answer, as `statusBody` in handlers.ts builds it. */
function signedIn(status: string | null, active: boolean): Reply {
  return {
    status: 200,
    body: {
      available: true,
      signedIn: true,
      plan: status === null ? null : 'monthly',
      status,
      active,
      currentPeriodEnd: status === null ? null : '2027-01-07T10:00:00.000Z',
      cancelAtPeriodEnd: false,
      message: null,
    },
  };
}

const SIGNED_OUT: Reply = { status: 200, body: { available: true, signedIn: false } };
const UNAVAILABLE: Reply = { status: 503, body: { available: false } };

function stubFetch(reply: Reply) {
  return vi.fn<BillingFetch>(async (url) => {
    if (url !== STATUS_URL) throw new TypeError(`no stub for ${url}`);
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), { status: reply.status });
  });
}

/** A real in-memory Storage; `tests/setup.ts` replaces `sessionStorage` with a no-op mock. */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, String(value));
    },
  };
}

beforeEach(() => {
  vi.stubGlobal('sessionStorage', memoryStorage());
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('access from the subscription status (ADR-002)', () => {
  it('maps an active and a trialing subscription to subscribed', async () => {
    expect(await readAccess(stubFetch(signedIn('active', true)))).toBe('subscribed');
    sessionStorage.clear();
    expect(await readAccess(stubFetch(signedIn('trialing', true)))).toBe('subscribed');
  });

  it('maps signed in with no subscription (status null) to no-subscription', async () => {
    expect(await readAccess(stubFetch(signedIn(null, false)))).toBe('no-subscription');
  });

  it('maps every other status to ended, and follows the server on a failed renewal still in its period', async () => {
    for (const status of ['past_due', 'canceled', 'unpaid', 'incomplete_expired', 'paused']) {
      sessionStorage.clear();
      expect(await readAccess(stubFetch(signedIn(status, false))), status).toBe('ended');
    }
    sessionStorage.clear();
    expect(await readAccess(stubFetch(signedIn('past_due', true)))).toBe('subscribed');
  });

  it('maps signed out to signed-out, and a 503, a network error or an unreadable answer to unavailable', async () => {
    expect(await readAccess(stubFetch(SIGNED_OUT))).toBe('signed-out');
    sessionStorage.clear();
    expect(await readAccess(stubFetch(UNAVAILABLE))).toBe('unavailable');
    const offline = vi.fn<BillingFetch>(async () => {
      throw new TypeError('offline');
    });
    expect(await readAccess(offline)).toBe('unavailable');
    expect(await readAccess(stubFetch({ status: 200, body: 'not an object' }))).toBe('unavailable');
  });
});

describe('the 5-minute access cache', () => {
  it('a second call within 5 minutes reads sessionStorage and makes no request', async () => {
    const fetchFn = stubFetch(signedIn('active', true));
    expect(await readAccess(fetchFn)).toBe('subscribed');
    expect(ACCESS_CACHE_KEY).toBe('rm.access.v1');
    expect(sessionStorage.getItem('rm.access.v1')).not.toBeNull();
    vi.setSystemTime(NOW.getTime() + ACCESS_CACHE_TTL_MS - 1000);
    expect(await readAccess(fetchFn)).toBe('subscribed');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('after 5 minutes ignores the cache and asks again', async () => {
    expect(ACCESS_CACHE_TTL_MS).toBe(5 * 60 * 1000);
    await readAccess(stubFetch(signedIn('active', true)));
    vi.setSystemTime(NOW.getTime() + ACCESS_CACHE_TTL_MS + 1);
    const later = stubFetch(signedIn('canceled', false));
    expect(await readAccess(later)).toBe('ended');
    expect(later).toHaveBeenCalledTimes(1);
  });

  it('stores only the result and a timestamp, and discards a malformed cached value', async () => {
    await readAccess(stubFetch(signedIn('active', true)));
    const stored = JSON.parse(sessionStorage.getItem(ACCESS_CACHE_KEY) ?? 'null') as Record<string, unknown>;
    expect(Object.keys(stored).sort()).toEqual(['at', 'result']);
    expect(stored).toEqual({ result: 'subscribed', at: NOW.getTime() });
    expect(JSON.stringify(stored)).not.toMatch(/token|@|email/i);

    for (const bad of ['{not json', JSON.stringify({ result: 'admin', at: NOW.getTime() }), JSON.stringify({ result: 'subscribed', at: 'soon' }), JSON.stringify({ result: 'subscribed', at: NOW.getTime() + 60_000 })]) {
      sessionStorage.setItem(ACCESS_CACHE_KEY, bad);
      const fetchFn = stubFetch(SIGNED_OUT);
      expect(await readAccess(fetchFn), bad).toBe('signed-out');
      expect(fetchFn, bad).toHaveBeenCalledTimes(1);
    }
  });

  it('never caches unavailable, and clearing on sign-out removes the key', async () => {
    await readAccess(stubFetch(UNAVAILABLE));
    expect(sessionStorage.getItem(ACCESS_CACHE_KEY)).toBeNull();
    const retry = stubFetch(signedIn('active', true));
    expect(await readAccess(retry)).toBe('subscribed');
    expect(retry).toHaveBeenCalledTimes(1);

    clearAccessCache();
    expect(sessionStorage.getItem(ACCESS_CACHE_KEY)).toBeNull();
    const afterSignOut = stubFetch(SIGNED_OUT);
    expect(await readAccess(afterSignOut)).toBe('signed-out');
    expect(afterSignOut).toHaveBeenCalledTimes(1);
  });
});
