/**
 * @module supabase/functions/_shared/alerts/store
 * @description Data access for saved searches and alert digests (unit U7),
 * and the small PostgREST client every U7 store uses.
 *
 * - {@link createRestClient}: Supabase's REST API (`/rest/v1/<table>`) with
 *   plain `fetch` and the service-role key, so the GitHub Actions jobs need
 *   no Supabase SDK (no new npm dependency) and the Edge Function shares the
 *   same code. Each request has a 10-second timeout.
 * - {@link createSavedSearchStore}: the saved-searches API's port: list,
 *   save (a duplicate query returns the existing row; at most
 *   {@link MAX_SAVED_SEARCHES} per account), and delete by owner, where
 *   another account's id is "not found", the same as a missing one.
 * - {@link createAlertStore}: the nightly job's port: the searches whose
 *   owner is active now (U6's `isActive`, AC8.12.4), claiming one digest per
 *   search and day (AC8.12.3), and recording the result, which moves
 *   `last_matched_at` forward and keeps the alerted item ids (AC8.12.2).
 *
 * Every database error, thrown client error and unreadable row becomes
 * `unavailable` with the database's message as `detail` (never an email).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { StoreResult } from '../billing/store.ts';
import { isActive, isSubscriptionStatus, type SubscriptionState } from '../billing/status.ts';

export type Row = Record<string, unknown>;

export interface RestError {
  status: number;
  /** The Postgres error code, for example `23505` (unique violation). */
  code: string | null;
  message: string;
}

export type RestResult<T> = { ok: true; value: T } | { ok: false; error: RestError };

/** The parts of `fetch` the client uses; Web `fetch` satisfies it. */
export type RestFetch = (
  url: string,
  init: { method: 'GET' | 'POST' | 'PATCH' | 'DELETE'; headers: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** Column → PostgREST operator expression, for example `{ account_id: 'eq.<id>' }`. */
export type Filters = Record<string, string>;

export interface SelectQuery {
  select: string;
  filters?: Filters;
  order?: string;
  limit?: number;
  offset?: number;
}

export interface RestClient {
  select(table: string, query: SelectQuery): Promise<RestResult<Row[]>>;
  /** Inserts and returns the rows; `merge` upserts on `onConflict`. */
  insert(table: string, rows: Row | Row[], options?: { onConflict?: string; merge?: boolean }): Promise<RestResult<Row[]>>;
  update(table: string, filters: Filters, patch: Row): Promise<RestResult<Row[]>>;
  /** Deletes and returns the deleted rows. */
  remove(table: string, filters: Filters): Promise<RestResult<Row[]>>;
}

export interface RestConfig {
  /** The project URL (`SUPABASE_URL`). */
  url: string;
  serviceRoleKey: string;
  fetch: RestFetch;
  timeoutMs?: number;
}

const REST_TIMEOUT_MS = 10_000;

/** PostgREST filter expressions; `in` quotes each value. */
export const filter = {
  eq: (value: string): string => `eq.${value}`,
  gt: (value: string): string => `gt.${value}`,
  in: (values: readonly string[]): string => `in.(${values.map((value) => `"${value.replace(/["\\]/g, '\\$&')}"`).join(',')})`,
};

/** Postgres unique violation and foreign-key violation codes. */
export const UNIQUE_VIOLATION = '23505';
export const FOREIGN_KEY_VIOLATION = '23503';

/** Rows read per page when a job lists a whole table. */
export const PAGE_SIZE = 1000;

async function readBody(response: { json(): Promise<unknown> }): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export function createRestClient(config: RestConfig): RestClient {
  const base = `${config.url.replace(/\/+$/, '')}/rest/v1/`;
  const timeoutMs = config.timeoutMs ?? REST_TIMEOUT_MS;

  const request = async (
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    table: string,
    params: Record<string, string>,
    options: { body?: unknown; prefer?: string } = {},
  ): Promise<RestResult<Row[]>> => {
    const url = `${base}${encodeURIComponent(table)}?${new URLSearchParams(params).toString()}`;
    const headers: Record<string, string> = {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      Accept: 'application/json',
    };
    if (options.prefer) headers.Prefer = options.prefer;
    const init: Parameters<RestFetch>[1] = { method, headers, signal: AbortSignal.timeout(timeoutMs) };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }
    try {
      const response = await config.fetch(url, init);
      const body = await readBody(response);
      if (!response.ok) {
        const error = (body ?? {}) as { code?: unknown; message?: unknown };
        return {
          ok: false,
          error: {
            status: response.status,
            code: typeof error.code === 'string' ? error.code : null,
            message: typeof error.message === 'string' ? error.message : `HTTP ${response.status}`,
          },
        };
      }
      return { ok: true, value: Array.isArray(body) ? (body as Row[]) : [] };
    } catch (error) {
      return { ok: false, error: { status: 0, code: null, message: error instanceof Error ? error.message : String(error) } };
    }
  };

  return {
    select: (table, query) => {
      const params: Record<string, string> = { select: query.select, ...query.filters };
      if (query.order) params.order = query.order;
      if (query.limit !== undefined) params.limit = String(query.limit);
      if (query.offset !== undefined) params.offset = String(query.offset);
      return request('GET', table, params);
    },
    insert: (table, rows, options = {}) => {
      const params: Record<string, string> = options.onConflict ? { on_conflict: options.onConflict } : {};
      const prefer = options.merge ? 'return=representation,resolution=merge-duplicates' : 'return=representation';
      return request('POST', table, params, { body: rows, prefer });
    },
    update: (table, filters, patch) => request('PATCH', table, filters, { body: patch, prefer: 'return=representation' }),
    remove: (table, filters) => request('DELETE', table, filters, { prefer: 'return=representation' }),
  };
}

/* -------------------------------------------------------------------------- */
/*  Shared mapping helpers                                                    */
/* -------------------------------------------------------------------------- */

export function unavailable<T>(detail: string): StoreResult<T> {
  return { ok: false, reason: 'unavailable', detail };
}

export function asString(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

export function asDate(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Reads every page of a select (ordered by `order`, so pages never overlap)
 * until a short page.
 */
export async function selectAll(rest: RestClient, table: string, query: Omit<SelectQuery, 'limit' | 'offset'>): Promise<RestResult<Row[]>> {
  const rows: Row[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await rest.select(table, { ...query, limit: PAGE_SIZE, offset });
    if (!page.ok) return page;
    rows.push(...page.value);
    if (page.value.length < PAGE_SIZE) return { ok: true, value: rows };
  }
}

/** A subscriptions row as U6's `isActive` reads it; `null` when unreadable. */
export function toSubscriptionState(row: Row): SubscriptionState | null {
  if (!isSubscriptionStatus(row.status)) return null;
  return { status: row.status, currentPeriodEnd: asDate(row.current_period_end), cancelAtPeriodEnd: row.cancel_at_period_end === true };
}

/* -------------------------------------------------------------------------- */
/*  Saved searches                                                            */
/* -------------------------------------------------------------------------- */

/** At most this many saved searches per account [assumption]. */
export const MAX_SAVED_SEARCHES = 25;

export type AlertLanguage = 'en' | 'sv';

export interface SavedSearch {
  id: string;
  accountId: string;
  /** The normalised query. */
  query: string;
  language: AlertLanguage;
  createdAt: Date;
  lastMatchedAt: Date;
  /** The UTC day of the last alert (`YYYY-MM-DD`), if any. */
  lastDigestOn: string | null;
  /** The item ids in the last alert, which the members' area marks new. */
  newItemIds: string[];
}

export type SaveOutcome = { kind: 'created'; search: SavedSearch } | { kind: 'existing'; search: SavedSearch } | { kind: 'limit' };

export interface SavedSearchStore {
  listByAccount(accountId: string): Promise<StoreResult<SavedSearch[]>>;
  save(input: { accountId: string; query: string; language: AlertLanguage }, now: Date): Promise<StoreResult<SaveOutcome>>;
  /** `not_found` for a missing id and for another account's id alike. */
  deleteOwned(accountId: string, id: string): Promise<StoreResult<'deleted' | 'not_found'>>;
}

export const SAVED_SEARCH_COLUMNS = 'id, account_id, query, language, created_at, last_matched_at, last_digest_on, new_item_ids';

export function toSavedSearch(row: Row): SavedSearch | null {
  const id = asString(row.id);
  const accountId = asString(row.account_id);
  const query = asString(row.query);
  const createdAt = asDate(row.created_at);
  const lastMatchedAt = asDate(row.last_matched_at);
  if (!id || !accountId || !query || !createdAt || !lastMatchedAt) return null;
  if (row.language !== 'en' && row.language !== 'sv') return null;
  const newItemIds = Array.isArray(row.new_item_ids) ? row.new_item_ids.filter((item): item is string => typeof item === 'string') : [];
  return { id, accountId, query, language: row.language, createdAt, lastMatchedAt, lastDigestOn: asString(row.last_digest_on), newItemIds };
}

function toSearches(rows: Row[]): StoreResult<SavedSearch[]> {
  const searches: SavedSearch[] = [];
  for (const row of rows) {
    const search = toSavedSearch(row);
    if (!search) return unavailable('unreadable saved_searches row');
    searches.push(search);
  }
  return { ok: true, value: searches };
}

export function createSavedSearchStore(rest: RestClient): SavedSearchStore {
  const findByQuery = async (accountId: string, query: string): Promise<StoreResult<SavedSearch | null>> => {
    const found = await rest.select('saved_searches', {
      select: SAVED_SEARCH_COLUMNS,
      filters: { account_id: filter.eq(accountId), query: filter.eq(query) },
      limit: 1,
    });
    if (!found.ok) return unavailable(found.error.message);
    const searches = toSearches(found.value);
    return searches.ok ? { ok: true, value: searches.value[0] ?? null } : searches;
  };

  return {
    async listByAccount(accountId) {
      const listed = await rest.select('saved_searches', {
        select: SAVED_SEARCH_COLUMNS,
        filters: { account_id: filter.eq(accountId) },
        order: 'created_at.asc',
        limit: MAX_SAVED_SEARCHES,
      });
      return listed.ok ? toSearches(listed.value) : unavailable(listed.error.message);
    },

    async save(input, now) {
      const existing = await findByQuery(input.accountId, input.query);
      if (!existing.ok) return existing;
      if (existing.value) return { ok: true, value: { kind: 'existing', search: existing.value } };
      const owned = await rest.select('saved_searches', { select: 'id', filters: { account_id: filter.eq(input.accountId) }, limit: MAX_SAVED_SEARCHES });
      if (!owned.ok) return unavailable(owned.error.message);
      if (owned.value.length >= MAX_SAVED_SEARCHES) return { ok: true, value: { kind: 'limit' } };
      const inserted = await rest.insert('saved_searches', {
        account_id: input.accountId,
        query: input.query,
        language: input.language,
        created_at: now.toISOString(),
        last_matched_at: now.toISOString(),
      });
      if (!inserted.ok) {
        if (inserted.error.code !== UNIQUE_VIOLATION) return unavailable(inserted.error.message);
        // Saved at the same moment by another request: answer with that row.
        const raced = await findByQuery(input.accountId, input.query);
        if (!raced.ok) return raced;
        return raced.value ? { ok: true, value: { kind: 'existing', search: raced.value } } : unavailable(inserted.error.message);
      }
      const search = inserted.value[0] ? toSavedSearch(inserted.value[0]) : null;
      return search ? { ok: true, value: { kind: 'created', search } } : unavailable('insert returned no readable row');
    },

    async deleteOwned(accountId, id) {
      const removed = await rest.remove('saved_searches', { id: filter.eq(id), account_id: filter.eq(accountId) });
      if (!removed.ok) return unavailable(removed.error.message);
      return { ok: true, value: removed.value.length > 0 ? 'deleted' : 'not_found' };
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Alert digests                                                             */
/* -------------------------------------------------------------------------- */

export interface AlertCandidate {
  search: SavedSearch;
  subscription: SubscriptionState | null;
}

export type ClaimOutcome = { kind: 'claimed'; digestId: string } | { kind: 'exists' } | { kind: 'gone' };

export interface DigestCompletion {
  digestId: string;
  searchId: string;
  status: 'sent' | 'failed';
  digestOn: string;
  itemIds: string[];
  matchedAt: Date;
}

export interface AlertStore {
  /** Every saved search whose owner's subscription is active at `now` (AC8.12.4). */
  listCandidates(now: Date): Promise<StoreResult<AlertCandidate[]>>;
  /**
   * Records the day's digest before sending: `exists` when one was already
   * claimed today (a re-run sends nothing), `gone` when the search was
   * deleted in the meantime.
   */
  claimDigest(input: { searchId: string; accountId: string; digestOn: string; itemIds: string[] }): Promise<StoreResult<ClaimOutcome>>;
  /** Marks the digest; a sent one also moves the search's window forward. */
  completeDigest(input: DigestCompletion): Promise<StoreResult<null>>;
}

/** Subscription lookups per request, to keep the `in.(...)` list short. */
const ACCOUNT_CHUNK = 100;

async function loadSubscriptions(rest: RestClient, accountIds: string[]): Promise<StoreResult<Map<string, SubscriptionState>>> {
  const states = new Map<string, SubscriptionState>();
  for (let start = 0; start < accountIds.length; start += ACCOUNT_CHUNK) {
    const chunk = accountIds.slice(start, start + ACCOUNT_CHUNK);
    const rows = await rest.select('subscriptions', {
      select: 'account_id, status, current_period_end, cancel_at_period_end',
      filters: { account_id: filter.in(chunk) },
    });
    if (!rows.ok) return unavailable(rows.error.message);
    for (const row of rows.value) {
      const accountId = asString(row.account_id);
      const state = toSubscriptionState(row);
      if (accountId && state) states.set(accountId, state);
    }
  }
  return { ok: true, value: states };
}

export function createAlertStore(rest: RestClient): AlertStore {
  return {
    async listCandidates(now) {
      const rows = await selectAll(rest, 'saved_searches', { select: SAVED_SEARCH_COLUMNS, order: 'id.asc' });
      if (!rows.ok) return unavailable(rows.error.message);
      const searches = toSearches(rows.value);
      if (!searches.ok) return searches;
      const accountIds = [...new Set(searches.value.map((search) => search.accountId))];
      const subscriptions = await loadSubscriptions(rest, accountIds);
      if (!subscriptions.ok) return subscriptions;
      const candidates: AlertCandidate[] = [];
      for (const search of searches.value) {
        const subscription = subscriptions.value.get(search.accountId) ?? null;
        if (isActive(subscription, now)) candidates.push({ search, subscription });
      }
      return { ok: true, value: candidates };
    },

    async claimDigest(input) {
      const inserted = await rest.insert('alert_digests', {
        saved_search_id: input.searchId,
        account_id: input.accountId,
        digest_on: input.digestOn,
        item_ids: input.itemIds,
        status: 'pending',
      });
      if (!inserted.ok) {
        if (inserted.error.code === UNIQUE_VIOLATION) return { ok: true, value: { kind: 'exists' } };
        if (inserted.error.code === FOREIGN_KEY_VIOLATION) return { ok: true, value: { kind: 'gone' } };
        return unavailable(inserted.error.message);
      }
      const digestId = asString(inserted.value[0]?.id);
      return digestId ? { ok: true, value: { kind: 'claimed', digestId } } : unavailable('insert returned no digest id');
    },

    async completeDigest(input) {
      const marked = await rest.update('alert_digests', { id: filter.eq(input.digestId) }, { status: input.status });
      if (!marked.ok) return unavailable(marked.error.message);
      if (input.status !== 'sent') return { ok: true, value: null };
      const advanced = await rest.update(
        'saved_searches',
        { id: filter.eq(input.searchId) },
        { last_matched_at: input.matchedAt.toISOString(), last_digest_on: input.digestOn, new_item_ids: input.itemIds },
      );
      return advanced.ok ? { ok: true, value: null } : unavailable(advanced.error.message);
    },
  };
}
