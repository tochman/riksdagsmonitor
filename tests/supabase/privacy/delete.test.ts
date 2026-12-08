/**
 * @module tests/supabase/privacy/delete
 * @description Account deletion (unit U8, AC8.10.4).
 *
 * - Privacy store: the auth user is deleted through the admin API; an
 *   already deleted user is `not_found`; an outage is `unavailable`.
 */

import { describe, expect, it, vi } from 'vitest';

import { createPrivacyStore, type AdminFetch } from '../../../supabase/functions/_shared/privacy/store.js';
import type { RestClient } from '../../../supabase/functions/_shared/alerts/store.js';
import { deleteAccount, handleAccountDelete, type DeletionPorts } from '../../../supabase/functions/_shared/privacy/delete.js';
import type { SubscriptionRecord } from '../../../supabase/functions/_shared/billing/store.js';
import type { AuthPort } from '../../../supabase/functions/_shared/accounts/ports.js';
import type { IncomingRequest } from '../../../supabase/functions/_shared/http.js';

const SUPABASE_URL = 'https://project-test.supabase.co';
const SERVICE_KEY = 'service-role-test';

type AdminReply = { status: number; body: unknown } | Error;

function adminStore(replies: AdminReply[]) {
  const calls: Array<{ url: string; method: string; headers: Record<string, string> }> = [];
  const fetchFn = vi.fn<AdminFetch>(async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers });
    const reply = replies.shift();
    if (!reply) throw new Error(`no reply for ${url}`);
    if (reply instanceof Error) throw reply;
    return { ok: reply.status >= 200 && reply.status < 300, status: reply.status, json: async () => reply.body };
  });
  const rest: RestClient = { select: vi.fn(), insert: vi.fn(), update: vi.fn(), remove: vi.fn() };
  return { calls, privacy: createPrivacyStore({ rest, admin: { url: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, fetch: fetchFn } }) };
}

describe('privacy store: deleting the auth user', () => {
  it('deletes the user through the admin API with the service role', async () => {
    const { privacy, calls } = adminStore([{ status: 200, body: {} }]);
    expect(await privacy.deleteUser('acct-1')).toEqual({ ok: true, value: 'deleted' });
    expect(calls[0]).toMatchObject({ url: `${SUPABASE_URL}/auth/v1/admin/users/acct-1`, method: 'DELETE' });
    expect(calls[0].headers.Authorization).toBe(`Bearer ${SERVICE_KEY}`);
  });

  it('reports a user that is already gone as not_found', async () => {
    const { privacy } = adminStore([{ status: 404, body: { msg: 'User not found' } }]);
    expect(await privacy.deleteUser('acct-1')).toEqual({ ok: true, value: 'not_found' });
  });

  it('is unavailable when Auth fails or cannot be reached', async () => {
    const { privacy } = adminStore([{ status: 503, body: {} }, new TypeError('fetch failed')]);
    expect(await privacy.deleteUser('acct-1')).toEqual({ ok: false, reason: 'unavailable', detail: 'HTTP 503' });
    expect(await privacy.deleteUser('acct-1')).toEqual({ ok: false, reason: 'unavailable', detail: 'fetch failed' });
  });
});

/* -------------------------------------------------------------------------- */

const SUBSCRIPTION: SubscriptionRecord = {
  accountId: 'acct-1',
  planId: 'monthly',
  status: 'active',
  currentPeriodEnd: new Date('2027-01-06T00:00:00Z'),
  cancelAtPeriodEnd: false,
  stripeCustomerId: 'cus_test_1',
  stripeSubscriptionId: 'sub_test_1',
};

function ports(overrides: Partial<{ [K in keyof DeletionPorts]: DeletionPorts[K] }> = {}) {
  const order: string[] = [];
  const base: DeletionPorts = {
    subscriptions: { findByAccount: vi.fn(async () => ({ ok: true as const, value: SUBSCRIPTION })) },
    stripe: {
      cancelSubscription: vi.fn(async () => {
        order.push('stripe');
        return { ok: true as const, value: 'canceled' as const };
      }),
    },
    privacy: {
      deleteUser: vi.fn(async () => {
        order.push('user');
        return { ok: true as const, value: 'deleted' as const };
      }),
    },
    storage: {
      removeAccountFiles: vi.fn(async () => {
        order.push('files');
        return { ok: true as const, value: 0 };
      }),
    },
    logger: { error: vi.fn(), info: vi.fn() },
  };
  return { order, ports: { ...base, ...overrides } };
}

describe('deleteAccount (AC8.10.4)', () => {
  it('cancels the subscription, then deletes the user, then removes the files', async () => {
    const { order, ports: p } = ports();
    expect(await deleteAccount('acct-1', p)).toEqual({ kind: 'deleted', filesRemoved: 0 });
    expect(order).toEqual(['stripe', 'user', 'files']);
    expect(p.stripe.cancelSubscription).toHaveBeenCalledWith('sub_test_1');
    expect(p.privacy.deleteUser).toHaveBeenCalledWith('acct-1');
    expect(p.storage.removeAccountFiles).toHaveBeenCalledWith('acct-1');
  });

  it('deletes nothing when Stripe fails', async () => {
    const { order, ports: p } = ports({
      stripe: { cancelSubscription: vi.fn(async () => ({ ok: false as const, reason: 'unavailable' as const, status: 503 })) },
    });
    expect(await deleteAccount('acct-1', p)).toEqual({ kind: 'stripe_unavailable', detail: 'stripe unavailable (503)' });
    expect(order).toEqual([]);
    expect(p.privacy.deleteUser).not.toHaveBeenCalled();
    expect(p.storage.removeAccountFiles).not.toHaveBeenCalled();
  });

  it('skips Stripe without a subscription, or with one that has already ended', async () => {
    const none = ports({ subscriptions: { findByAccount: vi.fn(async () => ({ ok: true as const, value: null })) } });
    expect(await deleteAccount('acct-1', none.ports)).toEqual({ kind: 'deleted', filesRemoved: 0 });
    expect(none.order).toEqual(['user', 'files']);
    const ended = ports({ subscriptions: { findByAccount: vi.fn(async () => ({ ok: true as const, value: { ...SUBSCRIPTION, status: 'canceled' as const } })) } });
    await deleteAccount('acct-1', ended.ports);
    expect(ended.order).toEqual(['user', 'files']);
  });

  it('answers signed_out on a replay, when the user is already gone', async () => {
    const { order, ports: p } = ports({
      subscriptions: { findByAccount: vi.fn(async () => ({ ok: true as const, value: null })) },
      privacy: { deleteUser: vi.fn(async () => ({ ok: true as const, value: 'not_found' as const })) },
    });
    expect(await deleteAccount('acct-1', p)).toEqual({ kind: 'signed_out' });
    expect(order).toEqual([]);
  });

  it('deletes nothing when the subscription cannot be read, or the user cannot be deleted', async () => {
    const dbDown = ports({ subscriptions: { findByAccount: vi.fn(async () => ({ ok: false as const, reason: 'unavailable' as const, detail: 'db down' })) } });
    expect(await deleteAccount('acct-1', dbDown.ports)).toEqual({ kind: 'unavailable', detail: 'db down' });
    expect(dbDown.order).toEqual([]);
    const authDown = ports({ privacy: { deleteUser: vi.fn(async () => ({ ok: false as const, reason: 'unavailable' as const, detail: 'HTTP 503' })) } });
    expect(await deleteAccount('acct-1', authDown.ports)).toEqual({ kind: 'unavailable', detail: 'HTTP 503' });
    expect(authDown.ports.storage.removeAccountFiles).not.toHaveBeenCalled();
  });

  it('still reports the account deleted when only the file removal fails, and logs it', async () => {
    const { ports: p } = ports({
      storage: { removeAccountFiles: vi.fn(async () => ({ ok: false as const, reason: 'unavailable' as const, detail: 'HTTP 500' })) },
    });
    expect(await deleteAccount('acct-1', p)).toEqual({ kind: 'deleted', filesRemoved: null });
    expect(p.logger.error).toHaveBeenCalledWith('account_delete_files_failed', { detail: 'HTTP 500' });
  });
});

/* -------------------------------------------------------------------------- */

const SITE = 'https://riksdagsmonitor.com';

function deleteRequest(options: { cookie?: string | null; origin?: string | null; body?: unknown; method?: string } = {}): IncomingRequest {
  const headers: Record<string, string | null> = {
    cookie: options.cookie === undefined ? 'rm_access=token; rm_refresh=refresh' : options.cookie,
    origin: options.origin === undefined ? SITE : options.origin,
  };
  return {
    method: options.method ?? 'POST',
    url: `${SITE}/api/account-delete`,
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
    json: async () => (options.body === undefined ? { confirm: 'DELETE' } : options.body),
  };
}

function deleteDeps(overrides: Partial<DeletionPorts> = {}, signedIn = true) {
  const auth: AuthPort = {
    sendSignInLink: vi.fn(),
    verifySignInLink: vi.fn(),
    getUser: vi.fn<AuthPort['getUser']>(async () => (signedIn ? { ok: true, value: { id: 'acct-1', email: 'reader@example.org' } } : { ok: false, reason: 'invalid' })),
    refreshSession: vi.fn<AuthPort['refreshSession']>(async () => ({ ok: false, reason: 'expired' })),
    signOut: vi.fn(),
  };
  return { ...ports(overrides).ports, auth, config: { siteOrigin: SITE } };
}

function json(result: { body: string | null }): unknown {
  return JSON.parse(result.body ?? 'null');
}

describe('account-delete handler (AC8.10.4)', () => {
  it('answers 401 without a session, deleting nothing', async () => {
    const deps = deleteDeps();
    const result = await handleAccountDelete(deleteRequest({ cookie: null }), deps);
    expect(result.status).toBe(401);
    expect(json(result)).toEqual({ error: 'signed_out' });
    expect(deps.privacy.deleteUser).not.toHaveBeenCalled();
  });

  it('answers 403 for a foreign Origin, before reading the session', async () => {
    const deps = deleteDeps();
    const result = await handleAccountDelete(deleteRequest({ origin: 'https://evil.example' }), deps);
    expect(result.status).toBe(403);
    expect(json(result)).toEqual({ error: 'forbidden_origin' });
    expect(deps.auth.getUser).not.toHaveBeenCalled();
  });

  it('answers 400 without the typed DELETE confirmation', async () => {
    for (const body of [{}, { confirm: 'delete' }, { confirm: 'yes' }, 'DELETE', null]) {
      const deps = deleteDeps();
      const result = await handleAccountDelete(deleteRequest({ body }), deps);
      expect(result.status, JSON.stringify(body)).toBe(400);
      expect(json(result)).toEqual({ error: 'confirmation_required' });
      expect(deps.privacy.deleteUser).not.toHaveBeenCalled();
    }
  });

  it('answers 503 when Stripe is down, deleting nothing', async () => {
    const deps = deleteDeps({ stripe: { cancelSubscription: vi.fn(async () => ({ ok: false as const, reason: 'unavailable' as const, status: 503 })) } });
    const result = await handleAccountDelete(deleteRequest(), deps);
    expect(result.status).toBe(503);
    expect(json(result)).toEqual({ error: 'deletion_unavailable' });
    expect(deps.privacy.deleteUser).not.toHaveBeenCalled();
  });

  it('deletes the account and clears the session cookies', async () => {
    const result = await handleAccountDelete(deleteRequest(), deleteDeps());
    expect(result.status).toBe(200);
    expect(json(result)).toEqual({ deleted: true });
    const cookies = result.headers.filter(([name]) => name === 'Set-Cookie').map(([, value]) => value);
    expect(cookies).toHaveLength(2);
    for (const cookie of cookies) expect(cookie).toContain('Max-Age=0');
    expect(result.headers).toContainEqual(['Cache-Control', 'private, no-store']);
  });

  it('answers 401 to a replay once the account is gone', async () => {
    const replay = await handleAccountDelete(deleteRequest(), deleteDeps({}, false));
    expect(replay.status).toBe(401);
    const raced = await handleAccountDelete(deleteRequest(), deleteDeps({ privacy: { deleteUser: vi.fn(async () => ({ ok: true as const, value: 'not_found' as const })) } }));
    expect(raced.status).toBe(401);
    expect(json(raced)).toEqual({ error: 'signed_out' });
  });

  it('answers 405 for anything but POST', async () => {
    expect((await handleAccountDelete(deleteRequest({ method: 'GET' }), deleteDeps())).status).toBe(405);
  });
});
