/**
 * @module tests/supabase/alerts/store
 * @description Saved searches and alert digests data access (unit U7): the
 * PostgREST fetch client (request shape, service-role headers, errors), and
 * the stores on top of it: list, save, delete by owner, a duplicate query,
 * the 25-search limit, loading only active owners' searches (AC8.12.4),
 * claiming one digest per search and day (AC8.12.3), and advancing
 * `last_matched_at`. Every database error becomes `unavailable`.
 */

import { describe, expect, it, vi } from 'vitest';
import {
  MAX_SAVED_SEARCHES,
  createAlertStore,
  createRestClient,
  createSavedSearchStore,
  type RestClient,
  type RestFetch,
  type RestResult,
  type Row,
} from '../../../supabase/functions/_shared/alerts/store.js';

const NOW = new Date('2026-12-06T05:00:00Z');

function searchRow(overrides: Row = {}): Row {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    account_id: 'acct-1',
    query: 'budget',
    language: 'en',
    created_at: '2026-12-01T10:00:00Z',
    last_matched_at: '2026-12-01T10:00:00Z',
    last_digest_on: null,
    new_item_ids: [],
    ...overrides,
  };
}

const ok = (value: Row[]): RestResult<Row[]> => ({ ok: true, value });
const fail = (code: string | null, message = 'db down', status = 500): RestResult<Row[]> => ({
  ok: false,
  error: { status, code, message },
});

/** A RestClient whose methods are `vi.fn()`s answering with `ok([])` unless told otherwise. */
function fakeRest(): { [K in keyof RestClient]: ReturnType<typeof vi.fn<RestClient[K]>> } {
  return {
    select: vi.fn<RestClient['select']>(async () => ok([])),
    insert: vi.fn<RestClient['insert']>(async () => ok([])),
    update: vi.fn<RestClient['update']>(async () => ok([])),
    remove: vi.fn<RestClient['remove']>(async () => ok([])),
  };
}

describe('createRestClient', () => {
  it('selects with the service-role headers and PostgREST filters, and maps errors', async () => {
    const fetchFn = vi
      .fn<RestFetch>()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [{ id: 'a' }] })
      .mockResolvedValueOnce({ ok: false, status: 409, json: async () => ({ code: '23505', message: 'duplicate key' }) })
      .mockRejectedValueOnce(new TypeError('fetch failed'));
    const rest = createRestClient({ url: 'https://project.supabase.example/', serviceRoleKey: 'service-key', fetch: fetchFn });

    const selected = await rest.select('saved_searches', { select: 'id, query', filters: { account_id: 'eq.acct-1' }, order: 'created_at.asc', limit: 25 });
    expect(selected).toEqual({ ok: true, value: [{ id: 'a' }] });
    const [url, init] = fetchFn.mock.calls[0];
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe('https://project.supabase.example/rest/v1/saved_searches');
    expect(parsed.searchParams.get('select')).toBe('id, query');
    expect(parsed.searchParams.get('account_id')).toBe('eq.acct-1');
    expect(parsed.searchParams.get('order')).toBe('created_at.asc');
    expect(parsed.searchParams.get('limit')).toBe('25');
    expect(init.method).toBe('GET');
    expect(init.headers.apikey).toBe('service-key');
    expect(init.headers.Authorization).toBe('Bearer service-key');

    const inserted = await rest.insert('briefing_issues', { week: '2026-W49' }, { onConflict: 'issue_id,account_id', merge: true });
    expect(inserted).toEqual({ ok: false, error: { status: 409, code: '23505', message: 'duplicate key' } });
    const [insertUrl, insertInit] = fetchFn.mock.calls[1];
    expect(new URL(insertUrl).searchParams.get('on_conflict')).toBe('issue_id,account_id');
    expect(insertInit.method).toBe('POST');
    expect(insertInit.headers.Prefer).toBe('return=representation,resolution=merge-duplicates');
    expect(JSON.parse(insertInit.body ?? '')).toEqual({ week: '2026-W49' });

    expect(await rest.remove('saved_searches', { id: 'eq.x' })).toEqual({ ok: false, error: { status: 0, code: null, message: 'fetch failed' } });
  });
});

describe('createSavedSearchStore', () => {
  it('lists an account’s searches, oldest first, with their new items', async () => {
    const rest = fakeRest();
    rest.select.mockResolvedValueOnce(ok([searchRow({ new_item_ids: ['vote:A', 'vote:B'], last_digest_on: '2026-12-05' })]));
    const result = await createSavedSearchStore(rest).listByAccount('acct-1');
    expect(result.ok && result.value).toEqual([
      {
        id: '11111111-1111-4111-8111-111111111111',
        accountId: 'acct-1',
        query: 'budget',
        language: 'en',
        createdAt: new Date('2026-12-01T10:00:00Z'),
        lastMatchedAt: new Date('2026-12-01T10:00:00Z'),
        lastDigestOn: '2026-12-05',
        newItemIds: ['vote:A', 'vote:B'],
      },
    ]);
    const [table, query] = rest.select.mock.calls[0];
    expect(table).toBe('saved_searches');
    expect(query.filters).toEqual({ account_id: 'eq.acct-1' });
  });

  it('saves a new search, starting its matching window now', async () => {
    const rest = fakeRest();
    rest.insert.mockResolvedValueOnce(ok([searchRow({ created_at: NOW.toISOString(), last_matched_at: NOW.toISOString() })]));
    const result = await createSavedSearchStore(rest).save({ accountId: 'acct-1', query: 'budget', language: 'en' }, NOW);
    expect(result.ok && result.value.kind).toBe('created');
    expect(rest.insert).toHaveBeenCalledWith('saved_searches', {
      account_id: 'acct-1',
      query: 'budget',
      language: 'en',
      created_at: NOW.toISOString(),
      last_matched_at: NOW.toISOString(),
    });
  });

  it('returns the existing row for a duplicate query, without inserting', async () => {
    const rest = fakeRest();
    rest.select.mockResolvedValueOnce(ok([searchRow()]));
    const result = await createSavedSearchStore(rest).save({ accountId: 'acct-1', query: 'budget', language: 'sv' }, NOW);
    expect(result.ok && result.value).toMatchObject({ kind: 'existing', search: { query: 'budget' } });
    expect(rest.insert).not.toHaveBeenCalled();
  });

  it('refuses a search over the limit of 25', async () => {
    expect(MAX_SAVED_SEARCHES).toBe(25);
    const rest = fakeRest();
    rest.select
      .mockResolvedValueOnce(ok([]))
      .mockResolvedValueOnce(ok(Array.from({ length: 25 }, (_, i) => ({ id: `s${i}` }))));
    const result = await createSavedSearchStore(rest).save({ accountId: 'acct-1', query: 'skatt', language: 'sv' }, NOW);
    expect(result).toEqual({ ok: true, value: { kind: 'limit' } });
    expect(rest.insert).not.toHaveBeenCalled();
  });

  it('deletes only the owner’s search; another account’s id is not found', async () => {
    const rest = fakeRest();
    rest.remove.mockResolvedValueOnce(ok([searchRow()])).mockResolvedValueOnce(ok([]));
    const store = createSavedSearchStore(rest);
    expect(await store.deleteOwned('acct-1', 'search-1')).toEqual({ ok: true, value: 'deleted' });
    expect(await store.deleteOwned('acct-2', 'search-1')).toEqual({ ok: true, value: 'not_found' });
    expect(rest.remove).toHaveBeenLastCalledWith('saved_searches', { id: 'eq.search-1', account_id: 'eq.acct-2' });
  });

  it('maps database errors to unavailable', async () => {
    const rest = fakeRest();
    rest.select.mockResolvedValue(fail(null));
    rest.remove.mockResolvedValue(fail('XX000'));
    const store = createSavedSearchStore(rest);
    expect(await store.listByAccount('acct-1')).toEqual({ ok: false, reason: 'unavailable', detail: 'db down' });
    expect(await store.save({ accountId: 'acct-1', query: 'budget', language: 'en' }, NOW)).toMatchObject({ ok: false, reason: 'unavailable' });
    expect(await store.deleteOwned('acct-1', 'x')).toMatchObject({ ok: false, reason: 'unavailable' });
  });
});

describe('createAlertStore', () => {
  it('loads only the searches whose owner is active now (AC8.12.4)', async () => {
    const rest = fakeRest();
    rest.select
      .mockResolvedValueOnce(ok([searchRow({ id: 'a', account_id: 'acct-1' }), searchRow({ id: 'b', account_id: 'acct-2' }), searchRow({ id: 'c', account_id: 'acct-3' })]))
      .mockResolvedValueOnce(ok([
        { account_id: 'acct-1', status: 'active', current_period_end: '2027-01-01T00:00:00Z', cancel_at_period_end: false },
        { account_id: 'acct-2', status: 'canceled', current_period_end: '2026-11-30T00:00:00Z', cancel_at_period_end: false },
      ]));
    const result = await createAlertStore(rest).listCandidates(NOW);
    expect(result.ok && result.value.map((c) => c.search.id)).toEqual(['a']);
    const [subsTable, subsQuery] = rest.select.mock.calls[1];
    expect(subsTable).toBe('subscriptions');
    expect(subsQuery.filters?.account_id).toBe('in.("acct-1","acct-2","acct-3")');
  });

  it('claims one digest per search and day: a second claim is refused, a deleted search is gone', async () => {
    const rest = fakeRest();
    rest.insert
      .mockResolvedValueOnce(ok([{ id: 'digest-1' }]))
      .mockResolvedValueOnce(fail('23505', 'duplicate key', 409))
      .mockResolvedValueOnce(fail('23503', 'foreign key', 409));
    const store = createAlertStore(rest);
    const input = { searchId: 'a', accountId: 'acct-1', digestOn: '2026-12-06', itemIds: ['vote:A'] };
    expect(await store.claimDigest(input)).toEqual({ ok: true, value: { kind: 'claimed', digestId: 'digest-1' } });
    expect(await store.claimDigest(input)).toEqual({ ok: true, value: { kind: 'exists' } });
    expect(await store.claimDigest(input)).toEqual({ ok: true, value: { kind: 'gone' } });
    expect(rest.insert.mock.calls[0]).toEqual([
      'alert_digests',
      { saved_search_id: 'a', account_id: 'acct-1', digest_on: '2026-12-06', item_ids: ['vote:A'], status: 'pending' },
    ]);
  });

  it('marks a sent digest and advances last_matched_at with the new item ids; a failed one leaves the search alone', async () => {
    const rest = fakeRest();
    const store = createAlertStore(rest);
    const done = await store.completeDigest({ digestId: 'digest-1', searchId: 'a', status: 'sent', digestOn: '2026-12-06', itemIds: ['vote:A'], matchedAt: NOW });
    expect(done).toEqual({ ok: true, value: null });
    expect(rest.update.mock.calls).toEqual([
      ['alert_digests', { id: 'eq.digest-1' }, { status: 'sent' }],
      ['saved_searches', { id: 'eq.a' }, { last_matched_at: NOW.toISOString(), last_digest_on: '2026-12-06', new_item_ids: ['vote:A'] }],
    ]);
    rest.update.mockClear();
    await store.completeDigest({ digestId: 'digest-2', searchId: 'b', status: 'failed', digestOn: '2026-12-06', itemIds: ['vote:B'], matchedAt: NOW });
    expect(rest.update.mock.calls).toEqual([['alert_digests', { id: 'eq.digest-2' }, { status: 'failed' }]]);
    rest.update.mockResolvedValueOnce(fail(null));
    expect(await store.completeDigest({ digestId: 'd', searchId: 'c', status: 'sent', digestOn: '2026-12-06', itemIds: [], matchedAt: NOW })).toMatchObject({ ok: false, reason: 'unavailable' });
  });
});
