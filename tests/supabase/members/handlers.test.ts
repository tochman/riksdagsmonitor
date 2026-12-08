/**
 * @module tests/supabase/members/handlers
 * @description The members' data access and handlers (unit U8).
 *
 * - Storage adapter: a download returns the file, a missing file is
 *   `not_found`, an upload sends the complete file once and replaces it,
 *   an account's files are listed and removed, and every outage is
 *   `unavailable`.
 * - Briefing reader: the issues newest first, and one issue.
 */

import { describe, expect, it, vi } from 'vitest';

import {
  createBriefingReader,
  createMembersStorage,
  type StorageFetch,
} from '../../../supabase/functions/_shared/members/storage.js';
import type { RestClient, RestResult, Row } from '../../../supabase/functions/_shared/alerts/store.js';
import type { AuthPort, AuthUser } from '../../../supabase/functions/_shared/accounts/ports.js';
import type { SubscriptionRecord, SubscriptionStore } from '../../../supabase/functions/_shared/billing/store.js';
import type { HttpResult, IncomingRequest } from '../../../supabase/functions/_shared/http.js';
import { handleMembersBriefings, handleMembersFile, type MembersDeps } from '../../../supabase/functions/_shared/members/handlers.js';
import type { BriefingReader, MembersStorage } from '../../../supabase/functions/_shared/members/storage.js';

const SUPABASE_URL = 'https://project-test.supabase.co';
const SERVICE_KEY = 'service-role-test';

type StorageReply = { status: number; body: string } | Error;

interface StorageCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

function fakeStorageFetch(replies: StorageReply[]) {
  const calls: StorageCall[] = [];
  const fetchFn = vi.fn<StorageFetch>(async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body });
    const reply = replies.shift();
    if (!reply) throw new Error(`no reply for ${url}`);
    if (reply instanceof Error) throw reply;
    return { ok: reply.status >= 200 && reply.status < 300, status: reply.status, text: async () => reply.body };
  });
  return { fetchFn, calls };
}

function storage(replies: StorageReply[]) {
  const fake = fakeStorageFetch(replies);
  return { ...fake, store: createMembersStorage({ url: `${SUPABASE_URL}/`, serviceRoleKey: SERVICE_KEY, fetch: fake.fetchFn }) };
}

describe('members storage adapter', () => {
  it('downloads a file from the private bucket with the service role', async () => {
    const { store, calls } = storage([{ status: 200, body: '{"version":1}' }]);
    const result = await store.download('forecasts.json');
    expect(result).toEqual({ ok: true, value: { body: '{"version":1}', contentType: 'application/json; charset=utf-8' } });
    expect(calls[0].method).toBe('GET');
    expect(calls[0].url).toBe(`${SUPABASE_URL}/storage/v1/object/members/forecasts.json`);
    expect(calls[0].headers.Authorization).toBe(`Bearer ${SERVICE_KEY}`);
    expect(calls[0].headers.apikey).toBe(SERVICE_KEY);
  });

  it('reports a missing file as not_found, however Storage words it', async () => {
    const { store } = storage([
      { status: 404, body: '' },
      { status: 400, body: '{"statusCode":"404","error":"not_found","message":"Object not found"}' },
    ]);
    expect(await store.download('voting-history/1.json')).toMatchObject({ ok: false, reason: 'not_found' });
    expect(await store.download('voting-history/2.json')).toMatchObject({ ok: false, reason: 'not_found' });
  });

  it('is unavailable when Storage fails or cannot be reached', async () => {
    const { store } = storage([{ status: 503, body: '' }, new TypeError('fetch failed')]);
    expect(await store.download('forecasts.json')).toEqual({ ok: false, reason: 'unavailable', detail: 'HTTP 503' });
    expect(await store.download('forecasts.json')).toEqual({ ok: false, reason: 'unavailable', detail: 'fetch failed' });
  });

  it('uploads the complete file in one request that replaces the old one', async () => {
    const body = JSON.stringify({ version: 1, votes: [] });
    const { store, calls } = storage([{ status: 200, body: '{"Key":"members/voting-history/1.json"}' }]);
    expect(await store.upload('voting-history/1.json', body)).toEqual({ ok: true, value: null });
    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe('POST');
    expect(calls[0].url).toBe(`${SUPABASE_URL}/storage/v1/object/members/voting-history/1.json`);
    expect(calls[0].headers['x-upsert']).toBe('true');
    expect(calls[0].headers['Content-Type']).toBe('application/json');
    expect(calls[0].body).toBe(body);
  });

  it('reports a failed upload as unavailable', async () => {
    const { store } = storage([{ status: 500, body: '{"message":"boom"}' }]);
    expect(await store.upload('forecasts.json', '{}')).toEqual({ ok: false, reason: 'unavailable', detail: 'HTTP 500' });
  });

  it("lists and removes an account's own files, and removes nothing when there are none", async () => {
    const { store, calls } = storage([
      { status: 200, body: '[{"name":"saved.json"},{"name":"notes.json"}]' },
      { status: 200, body: '[]' },
    ]);
    expect(await store.removeAccountFiles('acct-1')).toEqual({ ok: true, value: 2 });
    expect(calls[0].url).toBe(`${SUPABASE_URL}/storage/v1/object/list/members`);
    expect(JSON.parse(calls[0].body ?? '{}')).toMatchObject({ prefix: 'accounts/acct-1/' });
    expect(calls[1].method).toBe('DELETE');
    expect(JSON.parse(calls[1].body ?? '{}')).toEqual({ prefixes: ['accounts/acct-1/saved.json', 'accounts/acct-1/notes.json'] });

    const empty = storage([{ status: 200, body: '[]' }]);
    expect(await empty.store.removeAccountFiles('acct-1')).toEqual({ ok: true, value: 0 });
    expect(empty.calls).toHaveLength(1);
  });
});

/* -------------------------------------------------------------------------- */

function fakeRest(result: RestResult<Row[]>) {
  const select = vi.fn<RestClient['select']>(async () => result);
  const rest: RestClient = {
    select,
    insert: vi.fn<RestClient['insert']>(),
    update: vi.fn<RestClient['update']>(),
    remove: vi.fn<RestClient['remove']>(),
  };
  return { rest, select };
}

const ISSUE_ROW: Row = {
  id: '11111111-1111-4111-8111-111111111111',
  week: '2026-W49',
  title_en: 'The week in the Riksdag',
  title_sv: 'Veckan i riksdagen',
  body_en: 'English body',
  body_sv: 'Svensk text',
  published_at: '2026-12-04T07:00:00Z',
};

describe('briefing reader', () => {
  it('lists the issues newest first, without their bodies', async () => {
    const { rest, select } = fakeRest({ ok: true, value: [ISSUE_ROW] });
    const result = await createBriefingReader(rest).list();
    expect(select).toHaveBeenCalledWith('briefing_issues', expect.objectContaining({ order: 'published_at.desc' }));
    expect(select.mock.calls[0][1].select).not.toContain('body_en');
    expect(result).toEqual({
      ok: true,
      value: [{ id: ISSUE_ROW.id, week: '2026-W49', titleEn: 'The week in the Riksdag', titleSv: 'Veckan i riksdagen', publishedAt: '2026-12-04T07:00:00.000Z' }],
    });
  });

  it('reads one issue with both bodies, and null for an unknown id', async () => {
    const one = fakeRest({ ok: true, value: [ISSUE_ROW] });
    expect(await createBriefingReader(one.rest).get(String(ISSUE_ROW.id))).toMatchObject({ ok: true, value: { bodyEn: 'English body', bodySv: 'Svensk text' } });
    expect(one.select.mock.calls[0][1].filters).toEqual({ id: `eq.${String(ISSUE_ROW.id)}` });
    const none = fakeRest({ ok: true, value: [] });
    expect(await createBriefingReader(none.rest).get(String(ISSUE_ROW.id))).toEqual({ ok: true, value: null });
  });

  it('is unavailable when the database fails', async () => {
    const { rest } = fakeRest({ ok: false, error: { status: 503, code: null, message: 'down' } });
    expect(await createBriefingReader(rest).list()).toEqual({ ok: false, reason: 'unavailable', detail: 'down' });
  });
});

/* -------------------------------------------------------------------------- */
/*  Handlers                                                                  */
/* -------------------------------------------------------------------------- */

const NOW = new Date('2026-12-06T12:00:00Z');
const USER: AuthUser = { id: 'acct-1', email: 'reader@example.org' };
const ACTIVE: SubscriptionRecord = {
  accountId: 'acct-1',
  planId: 'monthly',
  status: 'active',
  currentPeriodEnd: new Date('2027-01-06T00:00:00Z'),
  cancelAtPeriodEnd: false,
  stripeCustomerId: 'cus_test_1',
  stripeSubscriptionId: 'sub_test_1',
};
const SIGNED_IN = 'rm_access=access-token; rm_refresh=refresh-token';
const ISSUE_ID = '11111111-1111-4111-8111-111111111111';

function get(url: string, cookie: string | null, method = 'GET'): IncomingRequest {
  return {
    method,
    url,
    headers: { get: (name: string) => (name.toLowerCase() === 'cookie' ? cookie : null) },
    json: async () => ({}),
  };
}

function handlerDeps(overrides: Partial<MembersDeps> = {}, sessionEnded = false): MembersDeps {
  const auth: AuthPort = {
    sendSignInLink: vi.fn(),
    verifySignInLink: vi.fn(),
    getUser: vi.fn<AuthPort['getUser']>(async () => (sessionEnded ? { ok: false, reason: 'expired' } : { ok: true, value: USER })),
    refreshSession: vi.fn<AuthPort['refreshSession']>(async () => ({ ok: false, reason: 'expired' })),
    signOut: vi.fn(),
  };
  const storageFake: MembersStorage = {
    download: vi.fn<MembersStorage['download']>(async () => ({ ok: true, value: { body: '{"version":1}', contentType: 'application/json; charset=utf-8' } })),
    upload: vi.fn(),
    removeAccountFiles: vi.fn(),
  };
  const briefings: BriefingReader = {
    list: vi.fn<BriefingReader['list']>(async () => ({
      ok: true,
      value: [
        { id: ISSUE_ID, week: '2026-W49', titleEn: 'Week 49', titleSv: 'Vecka 49', publishedAt: '2026-12-04T07:00:00.000Z' },
        { id: '22222222-2222-4222-8222-222222222222', week: '2026-W48', titleEn: 'Week 48', titleSv: 'Vecka 48', publishedAt: '2026-11-27T07:00:00.000Z' },
      ],
    })),
    get: vi.fn<BriefingReader['get']>(async (id) => ({
      ok: true,
      value: id === ISSUE_ID ? { id, week: '2026-W49', titleEn: 'Week 49', titleSv: 'Vecka 49', publishedAt: '2026-12-04T07:00:00.000Z', bodyEn: 'Body', bodySv: 'Text' } : null,
    })),
  };
  const subscriptions: Pick<SubscriptionStore, 'findByAccount'> = {
    findByAccount: vi.fn<SubscriptionStore['findByAccount']>(async () => ({ ok: true, value: ACTIVE })),
  };
  return { auth, subscriptions, storage: storageFake, briefings, logger: { error: vi.fn(), info: vi.fn() }, now: () => NOW, ...overrides };
}

function body(result: HttpResult): unknown {
  return JSON.parse(result.body ?? 'null');
}

const FILE_URL = 'https://riksdagsmonitor.com/api/members-file?path=';

describe('members-file', () => {
  it('answers 401 signed_out without a session, before Storage is asked (AC8.4.1)', async () => {
    const deps = handlerDeps();
    const result = await handleMembersFile(get(`${FILE_URL}forecasts.json`, null), deps);
    expect(result.status).toBe(401);
    expect(body(result)).toEqual({ error: 'signed_out' });
    expect(deps.storage.download).not.toHaveBeenCalled();
  });

  it('answers 401 signed_out after sign-out, when the cookies were cleared (AC8.4.3)', async () => {
    const result = await handleMembersFile(get(`${FILE_URL}forecasts.json`, 'rm_access=; rm_refresh='), handlerDeps());
    expect(result.status).toBe(401);
    expect(body(result)).toEqual({ error: 'signed_out' });
  });

  it('answers 401 session_expired when the session has ended (AC8.4.4)', async () => {
    const result = await handleMembersFile(get(`${FILE_URL}forecasts.json`, SIGNED_IN), handlerDeps({}, true));
    expect(result.status).toBe(401);
    expect(body(result)).toEqual({ error: 'session_expired' });
  });

  it('answers 403 subscription_ended for a lapsed subscription (AC8.4.2)', async () => {
    const deps = handlerDeps({
      subscriptions: { findByAccount: vi.fn<SubscriptionStore['findByAccount']>(async () => ({ ok: true, value: { ...ACTIVE, status: 'canceled', currentPeriodEnd: new Date('2026-11-01T00:00:00Z') } })) },
    });
    const result = await handleMembersFile(get(`${FILE_URL}forecasts.json`, SIGNED_IN), deps);
    expect(result.status).toBe(403);
    expect(body(result)).toEqual({ error: 'subscription_ended' });
    expect(deps.storage.download).not.toHaveBeenCalled();
  });

  it('answers 400 for a path outside the allow-list, without asking Storage', async () => {
    const deps = handlerDeps();
    for (const path of ['../secrets.json', 'accounts%2Facct-2%2Fdata.json', '']) {
      const result = await handleMembersFile(get(`${FILE_URL}${path}`, SIGNED_IN), deps);
      expect(result.status, path).toBe(400);
      expect(body(result)).toEqual({ error: 'invalid_path' });
    }
    expect(deps.storage.download).not.toHaveBeenCalled();
  });

  it('answers 404 for a missing file and 503 when Storage is down', async () => {
    const missing = handlerDeps({ storage: { download: vi.fn<MembersStorage['download']>(async () => ({ ok: false, reason: 'not_found', detail: 'HTTP 404' })) } });
    const notFound = await handleMembersFile(get(`${FILE_URL}voting-history/123.json`, SIGNED_IN), missing);
    expect(notFound.status).toBe(404);
    expect(body(notFound)).toEqual({ error: 'not_found' });
    const down = handlerDeps({ storage: { download: vi.fn<MembersStorage['download']>(async () => ({ ok: false, reason: 'unavailable', detail: 'HTTP 503' })) } });
    const unavailable = await handleMembersFile(get(`${FILE_URL}forecasts.json`, SIGNED_IN), down);
    expect(unavailable.status).toBe(503);
    expect(body(unavailable)).toEqual({ error: 'members_unavailable' });
    expect(down.logger.error).toHaveBeenCalledWith('members_file_unavailable', { detail: 'HTTP 503' });
  });

  it('serves the file to an active subscriber, private and never cached', async () => {
    const deps = handlerDeps();
    const result = await handleMembersFile(get(`${FILE_URL}voting-history/0999000000001.json`, SIGNED_IN), deps);
    expect(result.status).toBe(200);
    expect(result.body).toBe('{"version":1}');
    expect(result.headers).toContainEqual(['Cache-Control', 'private, no-store']);
    expect(result.headers).toContainEqual(['X-Content-Type-Options', 'nosniff']);
    expect(deps.storage.download).toHaveBeenCalledWith('voting-history/0999000000001.json');
  });

  it('answers 405 for anything but GET', async () => {
    const result = await handleMembersFile(get(`${FILE_URL}forecasts.json`, SIGNED_IN, 'POST'), handlerDeps());
    expect(result.status).toBe(405);
  });
});

const BRIEFINGS_URL = 'https://riksdagsmonitor.com/api/members-briefings';

describe('members-briefings', () => {
  it('applies the same access check', async () => {
    const deps = handlerDeps();
    expect((await handleMembersBriefings(get(BRIEFINGS_URL, null), deps)).status).toBe(401);
    expect((await handleMembersBriefings(get(BRIEFINGS_URL, SIGNED_IN), handlerDeps({}, true))).status).toBe(401);
    expect(deps.briefings.list).not.toHaveBeenCalled();
  });

  it('lists the issues newest first (AC8.5.1)', async () => {
    const result = await handleMembersBriefings(get(BRIEFINGS_URL, SIGNED_IN), handlerDeps());
    expect(result.status).toBe(200);
    const listed = body(result) as { issues: Array<{ week: string }> };
    expect(listed.issues.map((issue) => issue.week)).toEqual(['2026-W49', '2026-W48']);
    expect(result.headers).toContainEqual(['Cache-Control', 'private, no-store']);
  });

  it('opens one issue, and answers 404 for an unknown or malformed id', async () => {
    const one = await handleMembersBriefings(get(`${BRIEFINGS_URL}?id=${ISSUE_ID}`, SIGNED_IN), handlerDeps());
    expect(body(one)).toMatchObject({ issue: { id: ISSUE_ID, bodyEn: 'Body', bodySv: 'Text' } });
    const unknown = await handleMembersBriefings(get(`${BRIEFINGS_URL}?id=33333333-3333-4333-8333-333333333333`, SIGNED_IN), handlerDeps());
    expect(unknown.status).toBe(404);
    const deps = handlerDeps();
    const malformed = await handleMembersBriefings(get(`${BRIEFINGS_URL}?id=not-a-uuid`, SIGNED_IN), deps);
    expect(malformed.status).toBe(404);
    expect(deps.briefings.get).not.toHaveBeenCalled();
  });

  it('answers 503 when the database is down', async () => {
    const deps = handlerDeps({ briefings: { list: vi.fn<BriefingReader['list']>(async () => ({ ok: false, reason: 'unavailable', detail: 'down' })), get: vi.fn() } });
    const result = await handleMembersBriefings(get(BRIEFINGS_URL, SIGNED_IN), deps);
    expect(result.status).toBe(503);
    expect(body(result)).toEqual({ error: 'members_unavailable' });
  });
});
