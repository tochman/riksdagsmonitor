/**
 * @module tests/supabase/alerts/handlers
 * @description The saved-searches API (unit U7, AC8.12.1): a signed-in
 * session (401 `session_expired`) and an active subscription (403
 * `subscription_ended`) are required; POST and DELETE need the site Origin;
 * a valid save returns the row and a duplicate the existing one; the query
 * is 2 to 200 characters after normalising (400); the 26th search is 409;
 * deleting another account's id is 404, like a missing one; GET lists only
 * the reader's own searches with new-item counts; a store outage is 503.
 */

import { describe, expect, it, vi } from 'vitest';
import { normaliseText } from '../../../src/browser/shared/analytics/search.js';
import type { AuthPort, AuthResult, AuthUser } from '../../../supabase/functions/_shared/accounts/ports.js';
import type { HttpResult, IncomingRequest } from '../../../supabase/functions/_shared/http.js';
import type { SubscriptionRecord, SubscriptionStore } from '../../../supabase/functions/_shared/billing/store.js';
import type { SavedSearch, SavedSearchStore } from '../../../supabase/functions/_shared/alerts/store.js';
import { handleSavedSearches, normaliseQuery } from '../../../supabase/functions/_shared/alerts/handlers.js';

const ORIGIN = 'https://riksdagsmonitor.com';
const NOW = new Date('2026-12-06T12:00:00Z');
const SEARCH_ID = '11111111-1111-4111-8111-111111111111';

const USERS: Record<string, AuthUser> = {
  'token-1': { id: 'acct-1', email: 'reader@example.org' },
  'token-lapsed': { id: 'acct-lapsed', email: 'lapsed@example.org' },
};

function subscription(accountId: string, active: boolean): SubscriptionRecord {
  return {
    accountId,
    planId: 'monthly',
    status: active ? 'active' : 'canceled',
    currentPeriodEnd: active ? new Date('2027-01-06T00:00:00Z') : new Date('2026-11-06T00:00:00Z'),
    cancelAtPeriodEnd: false,
    stripeCustomerId: 'cus_test',
    stripeSubscriptionId: 'sub_test',
  };
}

function saved(overrides: Partial<SavedSearch> = {}): SavedSearch {
  return {
    id: SEARCH_ID,
    accountId: 'acct-1',
    query: 'riksdag budget',
    language: 'sv',
    createdAt: NOW,
    lastMatchedAt: NOW,
    lastDigestOn: null,
    newItemIds: [],
    ...overrides,
  };
}

function setup() {
  const auth: AuthPort = {
    sendSignInLink: vi.fn(),
    verifySignInLink: vi.fn(),
    refreshSession: vi.fn(async (): Promise<AuthResult<never>> => ({ ok: false, reason: 'expired' })),
    getUser: vi.fn(async (token: string): Promise<AuthResult<AuthUser>> => (USERS[token] ? { ok: true, value: USERS[token] } : { ok: false, reason: 'expired' })),
    signOut: vi.fn(),
  };
  const subscriptions = {
    findByAccount: vi.fn<SubscriptionStore['findByAccount']>(async (accountId) => ({ ok: true, value: subscription(accountId, accountId !== 'acct-lapsed') })),
  };
  const store = {
    listByAccount: vi.fn<SavedSearchStore['listByAccount']>(async () => ({ ok: true, value: [] })),
    save: vi.fn<SavedSearchStore['save']>(async (input) => ({ ok: true, value: { kind: 'created', search: saved({ query: input.query, language: input.language }) } })),
    deleteOwned: vi.fn<SavedSearchStore['deleteOwned']>(async () => ({ ok: true, value: 'deleted' })),
  };
  const logger = { error: vi.fn(), info: vi.fn() };
  return { auth, subscriptions, store, logger, now: () => NOW, config: { siteOrigin: ORIGIN } };
}

function request(method: string, options: { token?: string; origin?: string | null; body?: unknown; query?: string } = {}): IncomingRequest {
  const headers: Record<string, string> = {};
  if (options.token) headers.cookie = `rm_access=${options.token}`;
  if (options.origin !== null) headers.origin = options.origin ?? ORIGIN;
  return {
    method,
    url: `${ORIGIN}/api/saved-searches${options.query ?? ''}`,
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
    json: async () => options.body,
  };
}

function body(result: HttpResult): Record<string, unknown> {
  return JSON.parse(result.body ?? 'null') as Record<string, unknown>;
}

describe('handleSavedSearches', () => {
  it('answers 401 session_expired to a signed-out reader', async () => {
    const deps = setup();
    const result = await handleSavedSearches(request('GET'), deps);
    expect(result.status).toBe(401);
    expect(body(result)).toEqual({ error: 'session_expired' });
    expect(deps.store.listByAccount).not.toHaveBeenCalled();
  });

  it('answers 403 subscription_ended to a signed-in reader whose subscription lapsed', async () => {
    const deps = setup();
    const result = await handleSavedSearches(request('POST', { token: 'token-lapsed', body: { query: 'budget', language: 'en' } }), deps);
    expect(result.status).toBe(403);
    expect(body(result)).toEqual({ error: 'subscription_ended' });
    expect(deps.store.save).not.toHaveBeenCalled();
  });

  it('answers 403 forbidden_origin to a POST or DELETE from another site', async () => {
    const deps = setup();
    const post = await handleSavedSearches(request('POST', { token: 'token-1', origin: 'https://evil.example', body: { query: 'budget' } }), deps);
    const del = await handleSavedSearches(request('DELETE', { token: 'token-1', origin: null, query: `?id=${SEARCH_ID}` }), deps);
    expect([post.status, body(post).error]).toEqual([403, 'forbidden_origin']);
    expect([del.status, body(del).error]).toEqual([403, 'forbidden_origin']);
    expect(deps.store.save).not.toHaveBeenCalled();
    expect(deps.store.deleteOwned).not.toHaveBeenCalled();
  });

  it('saves a normalised query in the page language and returns the row (AC8.12.1)', async () => {
    const deps = setup();
    const result = await handleSavedSearches(request('POST', { token: 'token-1', body: { query: '  Riksdag   BUDGET ', language: 'sv' } }), deps);
    expect(result.status).toBe(201);
    expect(result.headers).toContainEqual(['Cache-Control', 'no-store']);
    expect(deps.store.save).toHaveBeenCalledWith({ accountId: 'acct-1', query: 'riksdag budget', language: 'sv' }, NOW);
    expect(body(result)).toEqual({
      search: { id: SEARCH_ID, query: 'riksdag budget', language: 'sv', createdAt: NOW.toISOString(), newItems: 0, lastDigestOn: null },
    });
    await handleSavedSearches(request('POST', { token: 'token-1', body: { query: 'skatt', language: 'de' } }), deps);
    expect(deps.store.save).toHaveBeenLastCalledWith({ accountId: 'acct-1', query: 'skatt', language: 'en' }, NOW);
  });

  it('answers 400 invalid_query to a query shorter than 2 or longer than 200 characters', async () => {
    const deps = setup();
    for (const query of [' a ', 'x'.repeat(201), 42]) {
      const result = await handleSavedSearches(request('POST', { token: 'token-1', body: { query } }), deps);
      expect([result.status, body(result).error]).toEqual([400, 'invalid_query']);
    }
    expect(deps.store.save).not.toHaveBeenCalled();
  });

  it('answers 409 too_many_searches to the 26th search', async () => {
    const deps = setup();
    deps.store.save.mockResolvedValueOnce({ ok: true, value: { kind: 'limit' } });
    const result = await handleSavedSearches(request('POST', { token: 'token-1', body: { query: 'budget' } }), deps);
    expect(result.status).toBe(409);
    expect(body(result)).toEqual({ error: 'too_many_searches', limit: 25 });
  });

  it('returns the existing row for a duplicate query', async () => {
    const deps = setup();
    deps.store.save.mockResolvedValueOnce({ ok: true, value: { kind: 'existing', search: saved({ newItemIds: ['vote:A'] }) } });
    const result = await handleSavedSearches(request('POST', { token: 'token-1', body: { query: 'Riksdag budget' } }), deps);
    expect(result.status).toBe(200);
    expect(body(result).search).toMatchObject({ id: SEARCH_ID, newItems: 1 });
  });

  it('answers 404 to a DELETE of another account’s id or a malformed id, and 204 to the owner', async () => {
    const deps = setup();
    deps.store.deleteOwned.mockResolvedValueOnce({ ok: true, value: 'not_found' });
    const foreign = await handleSavedSearches(request('DELETE', { token: 'token-1', query: `?id=${SEARCH_ID}` }), deps);
    expect([foreign.status, body(foreign).error]).toEqual([404, 'not_found']);
    expect(deps.store.deleteOwned).toHaveBeenCalledWith('acct-1', SEARCH_ID);
    const malformed = await handleSavedSearches(request('DELETE', { token: 'token-1', query: '?id=not-a-uuid' }), deps);
    expect([malformed.status, body(malformed).error]).toEqual([404, 'not_found']);
    expect(deps.store.deleteOwned).toHaveBeenCalledTimes(1);
    const own = await handleSavedSearches(request('DELETE', { token: 'token-1', query: `?id=${SEARCH_ID}` }), deps);
    expect(own.status).toBe(204);
  });

  it('lists only the reader’s own searches, with new-item counts and the last digest', async () => {
    const deps = setup();
    deps.store.listByAccount.mockResolvedValueOnce({ ok: true, value: [saved({ newItemIds: ['vote:A', 'vote:B'], lastDigestOn: '2026-12-06' })] });
    const result = await handleSavedSearches(request('GET', { token: 'token-1', origin: null }), deps);
    expect(result.status).toBe(200);
    expect(deps.store.listByAccount).toHaveBeenCalledWith('acct-1');
    expect(body(result)).toEqual({
      limit: 25,
      searches: [{ id: SEARCH_ID, query: 'riksdag budget', language: 'sv', createdAt: NOW.toISOString(), newItems: 2, lastDigestOn: '2026-12-06' }],
    });
  });

  it('answers 503 alerts_unavailable when the store or the subscription lookup is down, and 405 to other methods', async () => {
    const deps = setup();
    deps.store.listByAccount.mockResolvedValueOnce({ ok: false, reason: 'unavailable', detail: 'db down' });
    const store = await handleSavedSearches(request('GET', { token: 'token-1' }), deps);
    expect([store.status, body(store).error]).toEqual([503, 'alerts_unavailable']);
    deps.subscriptions.findByAccount.mockResolvedValueOnce({ ok: false, reason: 'unavailable', detail: 'db down' });
    const subs = await handleSavedSearches(request('GET', { token: 'token-1' }), deps);
    expect(subs.status).toBe(503);
    expect(deps.logger.error).toHaveBeenCalledWith('saved_searches_unavailable', expect.objectContaining({ detail: 'db down' }));
    const put = await handleSavedSearches(request('PUT', { token: 'token-1' }), deps);
    expect(put.status).toBe(405);
    expect(put.headers).toContainEqual(['Allow', 'GET, POST, DELETE']);
  });

  it('normalises queries exactly like U3’s normaliseText', () => {
    for (const sample of ['  Riksdag   BUDGET ', 'ÅÄÖ Skatt', 'Ärende\t2024/25:FiU23', 'İstanbul']) {
      expect(normaliseQuery(sample)).toBe(normaliseText(sample));
    }
  });
});
