/**
 * @module tests/supabase/members/gate
 * @description MembersAccessGate (unit U8, AC8.4.1–AC8.4.4): the session
 * from U1's cookies and U6's active rule decide every members' request.
 * No cookie (never signed in, or signed out) is `signed_out`; cookies whose
 * session has ended (30 days without use) are `session_expired`; a lapsed
 * subscription is `subscription_ended`; an active one, or `past_due` within
 * its paid period, is allowed. Each refusal maps to a fixed status and
 * code, never cached.
 */

import { describe, expect, it, vi } from 'vitest';

import type { AuthPort, AuthResult, AuthSession, AuthUser } from '../../../supabase/functions/_shared/accounts/ports.js';
import type { StoreResult, SubscriptionRecord, SubscriptionStore } from '../../../supabase/functions/_shared/billing/store.js';
import type { IncomingRequest } from '../../../supabase/functions/_shared/http.js';
import { checkMembersAccess, deniedResult, membersResult, type DeniedAccess } from '../../../supabase/functions/_shared/members/gate.js';

const NOW = new Date('2026-12-06T12:00:00Z');
const USER: AuthUser = { id: 'acct-1', email: 'reader@example.org' };

function request(cookie: string | null): IncomingRequest {
  return {
    method: 'GET',
    url: 'https://riksdagsmonitor.com/api/members-file?path=forecasts.json',
    headers: { get: (name: string) => (name.toLowerCase() === 'cookie' ? cookie : null) },
    json: async () => ({}),
  };
}

function subscription(overrides: Partial<SubscriptionRecord> = {}): SubscriptionRecord {
  return {
    accountId: 'acct-1',
    planId: 'monthly',
    status: 'active',
    currentPeriodEnd: new Date('2027-01-06T00:00:00Z'),
    cancelAtPeriodEnd: false,
    stripeCustomerId: 'cus_test_1',
    stripeSubscriptionId: 'sub_test_1',
    ...overrides,
  };
}

function deps(options: {
  user?: AuthResult<AuthUser>;
  refreshed?: AuthResult<AuthSession>;
  stored?: StoreResult<SubscriptionRecord | null>;
} = {}) {
  const auth: AuthPort = {
    sendSignInLink: vi.fn(),
    verifySignInLink: vi.fn(),
    getUser: vi.fn<AuthPort['getUser']>(async () => options.user ?? { ok: true, value: USER }),
    refreshSession: vi.fn<AuthPort['refreshSession']>(async () => options.refreshed ?? { ok: false, reason: 'expired' }),
    signOut: vi.fn(),
  };
  const findByAccount = vi.fn<SubscriptionStore['findByAccount']>(async () => options.stored ?? { ok: true, value: subscription() });
  return { auth, subscriptions: { findByAccount }, now: () => NOW };
}

describe('checkMembersAccess', () => {
  it('is signed_out without session cookies, before any lookup (AC8.4.1, AC8.4.3)', async () => {
    const d = deps();
    expect(await checkMembersAccess(request(null), d)).toEqual({ kind: 'signed_out' });
    expect(await checkMembersAccess(request('theme=dark'), d)).toEqual({ kind: 'signed_out' });
    expect(d.auth.getUser).not.toHaveBeenCalled();
    expect(d.subscriptions.findByAccount).not.toHaveBeenCalled();
  });

  it('is session_expired when the cookies are there but the session has ended (AC8.4.4)', async () => {
    const d = deps({ user: { ok: false, reason: 'expired' }, refreshed: { ok: false, reason: 'expired' } });
    expect(await checkMembersAccess(request('rm_access=old; rm_refresh=old'), d)).toEqual({ kind: 'session_expired' });
    expect(await checkMembersAccess(request('rm_refresh=old'), d)).toEqual({ kind: 'session_expired' });
  });

  it('is subscription_ended for a lapsed subscription or none at all (AC8.4.2)', async () => {
    const lapsed = deps({ stored: { ok: true, value: subscription({ status: 'canceled', currentPeriodEnd: new Date('2026-11-01T00:00:00Z') }) } });
    expect(await checkMembersAccess(request('rm_access=token'), lapsed)).toEqual({ kind: 'subscription_ended', cookies: [] });
    const none = deps({ stored: { ok: true, value: null } });
    expect(await checkMembersAccess(request('rm_access=token'), none)).toEqual({ kind: 'subscription_ended', cookies: [] });
  });

  it('allows an active subscriber, passing on renewed cookies', async () => {
    const d = deps({
      user: { ok: false, reason: 'expired' },
      refreshed: { ok: true, value: { accessToken: 'new-access', refreshToken: 'new-refresh', user: USER } },
    });
    const access = await checkMembersAccess(request('rm_access=old; rm_refresh=old'), d);
    expect(access.kind).toBe('allowed');
    expect(access.kind === 'allowed' && access.user).toEqual(USER);
    expect(access.kind === 'allowed' && access.cookies.join(';')).toContain('rm_access=new-access');
  });

  it('allows past_due within its paid period, but not after it (U6 rule)', async () => {
    const inPeriod = deps({ stored: { ok: true, value: subscription({ status: 'past_due' }) } });
    expect((await checkMembersAccess(request('rm_access=token'), inPeriod)).kind).toBe('allowed');
    const after = deps({ stored: { ok: true, value: subscription({ status: 'past_due', currentPeriodEnd: new Date('2026-12-01T00:00:00Z') }) } });
    expect((await checkMembersAccess(request('rm_access=token'), after)).kind).toBe('subscription_ended');
  });

  it('is unavailable when Auth or the database is down', async () => {
    const authDown = deps({ user: { ok: false, reason: 'unavailable' } });
    expect((await checkMembersAccess(request('rm_access=token'), authDown)).kind).toBe('unavailable');
    const dbDown = deps({ stored: { ok: false, reason: 'unavailable', detail: 'db down' } });
    expect(await checkMembersAccess(request('rm_access=token'), dbDown)).toEqual({ kind: 'unavailable', detail: 'db down' });
  });
});

describe('deniedResult', () => {
  it('maps each refusal to its status and stable code, privately and never cached', () => {
    const cases: Array<[DeniedAccess, number, string]> = [
      [{ kind: 'signed_out' }, 401, 'signed_out'],
      [{ kind: 'session_expired' }, 401, 'session_expired'],
      [{ kind: 'subscription_ended', cookies: [] }, 403, 'subscription_ended'],
      [{ kind: 'unavailable', detail: 'x' }, 503, 'members_unavailable'],
    ];
    for (const [access, status, code] of cases) {
      const result = deniedResult(access);
      expect(result.status, code).toBe(status);
      expect(JSON.parse(result.body ?? '{}')).toEqual({ error: code });
      expect(result.headers).toContainEqual(['Cache-Control', 'private, no-store']);
      expect(result.headers).toContainEqual(['X-Content-Type-Options', 'nosniff']);
    }
  });

  it('builds members results with renewed cookies and no other cache header', () => {
    const result = membersResult(200, { ok: true }, ['rm_access=a']);
    expect(result.headers.filter(([name]) => name === 'Cache-Control')).toEqual([['Cache-Control', 'private, no-store']]);
    expect(result.headers).toContainEqual(['Set-Cookie', 'rm_access=a']);
  });
});
