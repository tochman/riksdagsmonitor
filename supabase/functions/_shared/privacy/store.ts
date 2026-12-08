/**
 * @module supabase/functions/_shared/privacy/store
 * @description Data access for the personal-data download and account
 * deletion (unit U8, PersonalDataRequests, AC8.10.3, AC8.10.4).
 *
 * - The account (email, created date) comes from Supabase Auth's admin API
 *   (`GET /auth/v1/admin/users/<id>`), which also deletes the auth user
 *   (`DELETE`). Deleting it cascades, through the foreign keys in the U6
 *   and U7 migrations, to the subscription, saved searches, alert digests
 *   and email deliveries.
 * - Each table keyed to an account has one read, listed in
 *   {@link ACCOUNT_TABLES} with the columns it exports. A test compares the
 *   list with the migrations, so a new table keyed to `auth.users` cannot
 *   be left out of the download.
 * - `signal_events` holds no account id (U1), so no signal event is ever
 *   tied to an account.
 *
 * Reads go through U7's PostgREST client with the service role. Every
 * failure becomes `unavailable` with a detail for the logs (never an email).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { StoreResult } from '../billing/store.ts';
import { asDate, asString, filter, selectAll, unavailable, type RestClient, type Row } from '../alerts/store.ts';

/**
 * Every table whose rows reference `auth.users`, with the columns the
 * download includes. The account id column is filtered on, not exported.
 */
export const ACCOUNT_TABLES = {
  subscriptions: 'plan_id, status, current_period_end, cancel_at_period_end, stripe_customer_id, stripe_subscription_id, updated_at',
  saved_searches: 'id, query, language, created_at, last_matched_at, last_digest_on, new_item_ids',
  alert_digests: 'id, saved_search_id, digest_on, item_ids, status, created_at',
  email_deliveries: 'id, kind, template, issue_id, status, error_code, error_reason, attempted_at',
} as const;

export type AccountTable = keyof typeof ACCOUNT_TABLES;

export interface AccountRecord {
  id: string;
  email: string;
  /** ISO timestamp, or `null` when Auth does not say. */
  createdAt: string | null;
}

export interface PrivacyStore {
  /** The account, or `null` when it no longer exists. */
  readAccount(accountId: string): Promise<StoreResult<AccountRecord | null>>;
  /** The account's rows in one table, without the account id column. */
  readTable(table: AccountTable, accountId: string): Promise<StoreResult<Row[]>>;
  /** Deletes the auth user; `not_found` when it was already deleted. */
  deleteUser(accountId: string): Promise<StoreResult<'deleted' | 'not_found'>>;
}

/** The parts of `fetch` the admin calls use; Web `fetch` satisfies it. */
export type AdminFetch = (
  url: string,
  init: { method: 'GET' | 'DELETE'; headers: Record<string, string>; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export interface AdminConfig {
  url: string;
  serviceRoleKey: string;
  fetch: AdminFetch;
}

const ADMIN_TIMEOUT_MS = 10_000;

type AdminReply = { ok: true; status: number; body: unknown } | { ok: false; status: number; detail: string };

async function adminCall(config: AdminConfig, method: 'GET' | 'DELETE', accountId: string): Promise<AdminReply> {
  const url = `${config.url.replace(/\/+$/, '')}/auth/v1/admin/users/${encodeURIComponent(accountId)}`;
  try {
    const response = await config.fetch(url, {
      method,
      headers: { apikey: config.serviceRoleKey, Authorization: `Bearer ${config.serviceRoleKey}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(ADMIN_TIMEOUT_MS),
    });
    if (!response.ok) return { ok: false, status: response.status, detail: `HTTP ${response.status}` };
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return { ok: true, status: response.status, body };
  } catch (error) {
    return { ok: false, status: 0, detail: error instanceof Error ? error.message : String(error) };
  }
}

function toAccount(body: unknown): AccountRecord | null {
  const user = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const id = asString(user.id);
  const email = asString(user.email);
  if (!id || !email) return null;
  return { id, email, createdAt: asDate(user.created_at)?.toISOString() ?? null };
}

function withoutAccountId(row: Row): Row {
  const { account_id: _accountId, ...rest } = row;
  return rest;
}

export function createPrivacyStore(deps: { rest: RestClient; admin: AdminConfig }): PrivacyStore {
  return {
    async readAccount(accountId) {
      const reply = await adminCall(deps.admin, 'GET', accountId);
      if (!reply.ok) return reply.status === 404 ? { ok: true, value: null } : unavailable(reply.detail);
      const account = toAccount(reply.body);
      return account ? { ok: true, value: account } : unavailable('unreadable auth user');
    },

    async readTable(table, accountId) {
      // A stable order, so pages never overlap (subscriptions has one row per account).
      const order = table === 'subscriptions' ? 'account_id.asc' : 'id.asc';
      const rows = await selectAll(deps.rest, table, { select: ACCOUNT_TABLES[table], filters: { account_id: filter.eq(accountId) }, order });
      return rows.ok ? { ok: true, value: rows.value.map(withoutAccountId) } : unavailable(rows.error.message);
    },

    async deleteUser(accountId) {
      const reply = await adminCall(deps.admin, 'DELETE', accountId);
      if (reply.ok) return { ok: true, value: 'deleted' };
      return reply.status === 404 ? { ok: true, value: 'not_found' } : unavailable(reply.detail);
    },
  };
}
