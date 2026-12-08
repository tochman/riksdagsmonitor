/**
 * @module tests/supabase/privacy/export
 * @description The personal-data download (unit U8, AC8.10.3).
 *
 * - Privacy store: the account from Supabase Auth's admin API, and one read
 *   per account table, each filtered to the account; every table keyed to
 *   `auth.users` in the migrations is listed, so a new table cannot be
 *   left out of the download.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import {
  ACCOUNT_TABLES,
  createPrivacyStore,
  type AdminFetch,
} from '../../../supabase/functions/_shared/privacy/store.js';
import type { RestClient, RestResult, Row } from '../../../supabase/functions/_shared/alerts/store.js';
import { buildExport, handleAccountExport } from '../../../supabase/functions/_shared/privacy/export.js';
import type { AuthPort } from '../../../supabase/functions/_shared/accounts/ports.js';
import type { IncomingRequest } from '../../../supabase/functions/_shared/http.js';

const SUPABASE_URL = 'https://project-test.supabase.co';
const SERVICE_KEY = 'service-role-test';

type AdminReply = { status: number; body: unknown } | Error;

function fakeAdmin(replies: AdminReply[]) {
  const calls: Array<{ url: string; method: string; headers: Record<string, string> }> = [];
  const fetchFn = vi.fn<AdminFetch>(async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers });
    const reply = replies.shift();
    if (!reply) throw new Error(`no reply for ${url}`);
    if (reply instanceof Error) throw reply;
    return { ok: reply.status >= 200 && reply.status < 300, status: reply.status, json: async () => reply.body };
  });
  return { fetchFn, calls };
}

/** A fake PostgREST client holding rows of two accounts, answering `account_id=eq.<id>` filters. */
function fakeRest(tables: Record<string, Row[]>, failing: string[] = []) {
  const select = vi.fn<RestClient['select']>(async (table, query): Promise<RestResult<Row[]>> => {
    if (failing.includes(table)) return { ok: false, error: { status: 503, code: null, message: `${table} down` } };
    const wanted = query.filters?.account_id?.replace(/^eq\./, '');
    return { ok: true, value: (tables[table] ?? []).filter((row) => row.account_id === wanted) };
  });
  const rest: RestClient = { select, insert: vi.fn(), update: vi.fn(), remove: vi.fn() };
  return { rest, select };
}

function store(tables: Record<string, Row[]> = {}, admin: AdminReply[] = []) {
  const restFake = fakeRest(tables);
  const adminFake = fakeAdmin(admin);
  return {
    ...restFake,
    ...adminFake,
    privacy: createPrivacyStore({ rest: restFake.rest, admin: { url: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, fetch: adminFake.fetchFn } }),
  };
}

/** The tables whose rows reference `auth.users` in the migrations. */
function tablesKeyedToAccounts(): string[] {
  const dir = resolve(process.cwd(), 'supabase/migrations');
  const tables: string[] = [];
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.sql')).sort()) {
    const sql = readFileSync(resolve(dir, file), 'utf8').replace(/--.*$/gm, '');
    for (const match of sql.matchAll(/create table if not exists public\.(\w+) \(([\s\S]*?)\n\);/g)) {
      if (/references auth\.users/.test(match[2])) tables.push(match[1]);
    }
  }
  return tables.sort();
}

describe('privacy store', () => {
  it('lists every table keyed to an account in the migrations', () => {
    expect(Object.keys(ACCOUNT_TABLES).sort()).toEqual(tablesKeyedToAccounts());
  });

  it('reads the account from the Auth admin API with the service role', async () => {
    const { privacy, calls } = store({}, [{ status: 200, body: { id: 'acct-1', email: 'reader@example.org', created_at: '2026-12-01T10:00:00Z' } }]);
    expect(await privacy.readAccount('acct-1')).toEqual({
      ok: true,
      value: { id: 'acct-1', email: 'reader@example.org', createdAt: '2026-12-01T10:00:00.000Z' },
    });
    expect(calls[0]).toMatchObject({ url: `${SUPABASE_URL}/auth/v1/admin/users/acct-1`, method: 'GET' });
    expect(calls[0].headers.Authorization).toBe(`Bearer ${SERVICE_KEY}`);
  });

  it('reads a missing account as null and an outage as unavailable', async () => {
    const { privacy } = store({}, [{ status: 404, body: {} }, { status: 500, body: {} }, new TypeError('fetch failed')]);
    expect(await privacy.readAccount('acct-1')).toEqual({ ok: true, value: null });
    expect(await privacy.readAccount('acct-1')).toEqual({ ok: false, reason: 'unavailable', detail: 'HTTP 500' });
    expect(await privacy.readAccount('acct-1')).toEqual({ ok: false, reason: 'unavailable', detail: 'fetch failed' });
  });

  it("reads each account table once, filtered to the account, without the account id column", async () => {
    const { privacy, select } = store({
      saved_searches: [
        { id: 's1', account_id: 'acct-1', query: 'budget' },
        { id: 's2', account_id: 'acct-2', query: 'skatt' },
      ],
    });
    for (const table of Object.keys(ACCOUNT_TABLES) as Array<keyof typeof ACCOUNT_TABLES>) {
      const result = await privacy.readTable(table, 'acct-1');
      expect(result.ok, table).toBe(true);
    }
    expect(select).toHaveBeenCalledTimes(Object.keys(ACCOUNT_TABLES).length);
    for (const [table, query] of select.mock.calls) {
      expect(query.filters, table).toEqual({ account_id: 'eq.acct-1' });
      expect(query.select, table).toBe(ACCOUNT_TABLES[table as keyof typeof ACCOUNT_TABLES]);
    }
    expect(await privacy.readTable('saved_searches', 'acct-1')).toEqual({ ok: true, value: [{ id: 's1', query: 'budget' }] });
  });

  it('reports a table outage as unavailable (table)', async () => {
    const restFake = fakeRest({}, ['email_deliveries']);
    const privacy = createPrivacyStore({ rest: restFake.rest, admin: { url: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, fetch: fakeAdmin([]).fetchFn } });
    expect(await privacy.readTable('email_deliveries', 'acct-1')).toEqual({ ok: false, reason: 'unavailable', detail: 'email_deliveries down' });
  });
});

/* -------------------------------------------------------------------------- */

const NOW = new Date('2026-12-06T12:00:00Z');
const ACCOUNT_REPLY = { status: 200, body: { id: 'acct-1', email: 'reader@example.org', created_at: '2026-12-01T10:00:00Z' } };

const TWO_ACCOUNTS: Record<string, Row[]> = {
  subscriptions: [
    { account_id: 'acct-1', plan_id: 'monthly', status: 'active', current_period_end: '2027-01-01T00:00:00Z' },
    { account_id: 'acct-2', plan_id: 'yearly', status: 'active', current_period_end: '2027-06-01T00:00:00Z' },
  ],
  saved_searches: [
    { id: 's1', account_id: 'acct-1', query: 'budget' },
    { id: 's2', account_id: 'acct-2', query: 'skatt' },
  ],
  alert_digests: [
    { id: 'd1', account_id: 'acct-1', item_ids: ['vote:A'] },
    { id: 'd2', account_id: 'acct-2', item_ids: ['vote:B'] },
  ],
  email_deliveries: [
    { id: 'e1', account_id: 'acct-1', kind: 'alert', status: 'sent' },
    { id: 'e2', account_id: 'acct-2', kind: 'briefing', status: 'failed' },
  ],
};

describe('buildExport (AC8.10.3)', () => {
  it('includes the account and every account table', async () => {
    const { privacy } = store(TWO_ACCOUNTS, [ACCOUNT_REPLY]);
    const result = await buildExport('acct-1', privacy, NOW);
    expect(result.ok).toBe(true);
    const document = result.ok ? result.value : null;
    expect(document).toMatchObject({
      generatedAt: NOW.toISOString(),
      account: { email: 'reader@example.org', createdAt: '2026-12-01T10:00:00.000Z' },
      subscription: { plan_id: 'monthly', status: 'active' },
      savedSearches: [{ id: 's1', query: 'budget' }],
      alertDigests: [{ id: 'd1', item_ids: ['vote:A'] }],
      emailDeliveries: [{ id: 'e1', kind: 'alert', status: 'sent' }],
      signalEvents: [],
    });
  });

  it("holds nothing that belongs to another account", async () => {
    const { privacy } = store(TWO_ACCOUNTS, [ACCOUNT_REPLY]);
    const result = await buildExport('acct-1', privacy, NOW);
    const text = JSON.stringify(result.ok ? result.value : {});
    for (const foreign of ['acct-2', 's2', 'skatt', 'd2', 'vote:B', 'e2', 'yearly']) expect(text, foreign).not.toContain(foreign);
  });

  it('has a null subscription and empty lists for an account with nothing stored', async () => {
    const { privacy } = store({}, [ACCOUNT_REPLY]);
    const result = await buildExport('acct-1', privacy, NOW);
    expect(result).toMatchObject({ ok: true, value: { subscription: null, savedSearches: [], alertDigests: [], emailDeliveries: [] } });
  });

  it('is null when the account no longer exists, and unavailable when a store is down', async () => {
    const gone = store(TWO_ACCOUNTS, [{ status: 404, body: {} }]);
    expect(await buildExport('acct-1', gone.privacy, NOW)).toEqual({ ok: true, value: null });
    const restFake = fakeRest(TWO_ACCOUNTS, ['alert_digests']);
    const privacy = createPrivacyStore({ rest: restFake.rest, admin: { url: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, fetch: fakeAdmin([ACCOUNT_REPLY]).fetchFn } });
    expect(await buildExport('acct-1', privacy, NOW)).toEqual({ ok: false, reason: 'unavailable', detail: 'alert_digests down' });
  });
});

/* -------------------------------------------------------------------------- */

function exportRequest(cookie: string | null, method = 'GET'): IncomingRequest {
  return {
    method,
    url: 'https://riksdagsmonitor.com/api/account-export',
    headers: { get: (name: string) => (name.toLowerCase() === 'cookie' ? cookie : null) },
    json: async () => ({}),
  };
}

function exportDeps(admin: AdminReply[], signedIn = true) {
  const { privacy } = store(TWO_ACCOUNTS, admin);
  const auth: AuthPort = {
    sendSignInLink: vi.fn(),
    verifySignInLink: vi.fn(),
    getUser: vi.fn<AuthPort['getUser']>(async () => (signedIn ? { ok: true, value: { id: 'acct-1', email: 'reader@example.org' } } : { ok: false, reason: 'expired' })),
    refreshSession: vi.fn<AuthPort['refreshSession']>(async () => ({ ok: false, reason: 'expired' })),
    signOut: vi.fn(),
  };
  return { auth, store: privacy, logger: { error: vi.fn(), info: vi.fn() }, now: () => NOW };
}

describe('account-export handler (AC8.10.3)', () => {
  it('answers 401 without a session, and session_expired when it has ended', async () => {
    const signedOut = await handleAccountExport(exportRequest(null), exportDeps([]));
    expect(signedOut.status).toBe(401);
    expect(JSON.parse(signedOut.body ?? '{}')).toEqual({ error: 'signed_out' });
    const expired = await handleAccountExport(exportRequest('rm_access=old'), exportDeps([], false));
    expect(expired.status).toBe(401);
    expect(JSON.parse(expired.body ?? '{}')).toEqual({ error: 'session_expired' });
  });

  it('downloads the JSON file as an attachment, private and never cached', async () => {
    const result = await handleAccountExport(exportRequest('rm_access=token'), exportDeps([ACCOUNT_REPLY]));
    expect(result.status).toBe(200);
    expect(result.headers).toContainEqual(['Content-Disposition', 'attachment; filename="riksdagsmonitor-data.json"']);
    expect(result.headers).toContainEqual(['Content-Type', 'application/json; charset=utf-8']);
    expect(result.headers).toContainEqual(['Cache-Control', 'private, no-store']);
    const document = JSON.parse(result.body ?? '{}');
    expect(document).toMatchObject({ format: 'riksdagsmonitor-personal-data', account: { email: 'reader@example.org' }, savedSearches: [{ id: 's1' }] });
  });

  it('answers 503 when a store is down, and 401 when the account is already gone', async () => {
    const down = await handleAccountExport(exportRequest('rm_access=token'), exportDeps([{ status: 500, body: {} }]));
    expect(down.status).toBe(503);
    expect(JSON.parse(down.body ?? '{}')).toEqual({ error: 'export_unavailable' });
    const gone = await handleAccountExport(exportRequest('rm_access=token'), exportDeps([{ status: 404, body: {} }]));
    expect(gone.status).toBe(401);
  });

  it('answers 405 for anything but GET', async () => {
    expect((await handleAccountExport(exportRequest('rm_access=token', 'POST'), exportDeps([]))).status).toBe(405);
  });
});
