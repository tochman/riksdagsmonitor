/**
 * @module tests/supabase/accounts/handlers
 * @description Unit tests for AccountSession: the Supabase `AuthPort`
 * adapter, and the sign-in, callback, sign-out and session handlers with a
 * fake `AuthPort` and `SignalStore` (US8.3, US8.4, US8.8, NFR8).
 */

import { describe, it, expect, vi, type Mock } from 'vitest';
import {
  createSupabaseAuthPort,
  type AuthPort,
  type AuthSession,
  type SupabaseAdminLike,
  type SupabaseAuthLike,
  type SupabaseErrorLike,
  type SupabaseSessionLike,
} from '../../../supabase/functions/_shared/accounts/ports.js';
import {
  handleCallback,
  handleSession,
  handleSignIn,
  handleSignOut,
  type AccountsDeps,
} from '../../../supabase/functions/_shared/accounts/handlers.js';
import type { HttpResult, IncomingRequest, Logger } from '../../../supabase/functions/_shared/http.js';
import type { SignalStore } from '../../../supabase/functions/_shared/ops/signals.js';

const EMAIL = 'reader@example.org';

const SUPABASE_USER = {
  id: 'user-1',
  email: EMAIL,
  created_at: '2025-01-10T09:00:00.000Z',
  last_sign_in_at: '2026-12-04T12:00:00.000Z',
};

const SUPABASE_SESSION: SupabaseSessionLike = {
  access_token: 'access-token-1',
  refresh_token: 'refresh-token-1',
  user: SUPABASE_USER,
};

const NETWORK_ERROR: SupabaseErrorLike = { message: 'fetch failed', status: 0, name: 'AuthRetryableFetchError' };
const EXPIRED_ERROR: SupabaseErrorLike = { message: 'Token has expired or is invalid', status: 403, code: 'otp_expired' };

/** A fake Supabase auth client where every call succeeds unless overridden. */
function fakeSupabaseAuth(overrides: Partial<Record<keyof SupabaseAuthLike, ReturnType<typeof vi.fn>>> = {}) {
  const auth = {
    signInWithOtp: vi.fn(async () => ({ error: null })),
    verifyOtp: vi.fn(async () => ({ data: { session: SUPABASE_SESSION, user: SUPABASE_USER }, error: null })),
    refreshSession: vi.fn(async () => ({ data: { session: SUPABASE_SESSION }, error: null })),
    getUser: vi.fn(async () => ({ data: { user: SUPABASE_USER }, error: null })),
    ...overrides,
  };
  return auth as typeof auth & SupabaseAuthLike;
}

function fakeSupabaseAdmin(signOut = vi.fn(async () => ({ error: null }))) {
  const admin = { signOut };
  return admin as typeof admin & SupabaseAdminLike;
}

describe('createSupabaseAuthPort (Supabase adapter)', () => {
  it('sends the sign-in link through signInWithOtp, creating the account if needed', async () => {
    const auth = fakeSupabaseAuth();
    const port = createSupabaseAuthPort({ auth, admin: fakeSupabaseAdmin() });
    const result = await port.sendSignInLink(EMAIL, 'https://riksdagsmonitor.com/api/auth-callback?returnTo=%2Fmembers%2F');
    expect(result).toEqual({ ok: true, value: null });
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: EMAIL,
      options: {
        emailRedirectTo: 'https://riksdagsmonitor.com/api/auth-callback?returnTo=%2Fmembers%2F',
        shouldCreateUser: true,
      },
    });
  });

  it('verifies the link and maps the session, telling a new account from a returning one', async () => {
    const newUser = { ...SUPABASE_USER, created_at: '2026-12-04T11:50:00.000Z' };
    const auth = fakeSupabaseAuth({
      verifyOtp: vi.fn(async () => ({ data: { session: { ...SUPABASE_SESSION, user: newUser }, user: newUser }, error: null })),
    });
    const port = createSupabaseAuthPort({ auth, admin: fakeSupabaseAdmin() });
    const result = await port.verifySignInLink('hash-1');
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'hash-1', type: 'email' });
    expect(result).toEqual({
      ok: true,
      value: {
        session: { accessToken: 'access-token-1', refreshToken: 'refresh-token-1', user: { id: 'user-1', email: EMAIL } },
        isNewAccount: true,
      },
    });
    const returning = await createSupabaseAuthPort({ auth: fakeSupabaseAuth(), admin: fakeSupabaseAdmin() }).verifySignInLink('hash-2');
    expect(returning.ok && returning.value.isNewAccount).toBe(false);
  });

  it('maps an expired link and an expired refresh token to "expired"', async () => {
    const auth = fakeSupabaseAuth({
      verifyOtp: vi.fn(async () => ({ data: { session: null, user: null }, error: EXPIRED_ERROR })),
      refreshSession: vi.fn(async () => ({ data: { session: null }, error: { message: 'Invalid Refresh Token', status: 400 } })),
    });
    const port = createSupabaseAuthPort({ auth, admin: fakeSupabaseAdmin() });
    expect(await port.verifySignInLink('old-hash')).toEqual({ ok: false, reason: 'expired' });
    expect(await port.refreshSession('refresh-token-0')).toEqual({ ok: false, reason: 'expired' });
  });

  it('refreshes a session and looks up the user by access token', async () => {
    const auth = fakeSupabaseAuth();
    const port = createSupabaseAuthPort({ auth, admin: fakeSupabaseAdmin() });
    const refreshed = await port.refreshSession('refresh-token-1');
    expect(auth.refreshSession).toHaveBeenCalledWith({ refresh_token: 'refresh-token-1' });
    expect(refreshed.ok && refreshed.value.accessToken).toBe('access-token-1');
    expect(await port.getUser('access-token-1')).toEqual({ ok: true, value: { id: 'user-1', email: EMAIL } });
    expect(auth.getUser).toHaveBeenCalledWith('access-token-1');
  });

  it('treats a user without an email as invalid', async () => {
    const auth = fakeSupabaseAuth({ getUser: vi.fn(async () => ({ data: { user: { id: 'user-2' } }, error: null })) });
    const port = createSupabaseAuthPort({ auth, admin: fakeSupabaseAdmin() });
    expect(await port.getUser('access-token-1')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('signs out with the access token, refreshing first when only the refresh token is left', async () => {
    const auth = fakeSupabaseAuth();
    const admin = fakeSupabaseAdmin();
    const port = createSupabaseAuthPort({ auth, admin });
    expect(await port.signOut({ accessToken: 'access-token-1', refreshToken: 'refresh-token-1' })).toEqual({ ok: true, value: null });
    expect(admin.signOut).toHaveBeenLastCalledWith('access-token-1', 'local');
    expect(auth.refreshSession).not.toHaveBeenCalled();

    await port.signOut({ refreshToken: 'refresh-token-1' });
    expect(auth.refreshSession).toHaveBeenCalledWith({ refresh_token: 'refresh-token-1' });
    expect(admin.signOut).toHaveBeenCalledTimes(2);
  });

  it('treats a sign-out whose refresh token has already expired as done', async () => {
    const auth = fakeSupabaseAuth({
      refreshSession: vi.fn(async () => ({ data: { session: null }, error: { message: 'Invalid Refresh Token', status: 400 } })),
    });
    const admin = fakeSupabaseAdmin();
    const result = await createSupabaseAuthPort({ auth, admin }).signOut({ refreshToken: 'refresh-token-0' });
    expect(result).toEqual({ ok: true, value: null });
    expect(admin.signOut).not.toHaveBeenCalled();
  });

  it('turns network errors, thrown errors and 5xx answers into "unavailable"', async () => {
    const auth = fakeSupabaseAuth({
      signInWithOtp: vi.fn(async () => ({ error: NETWORK_ERROR })),
      verifyOtp: vi.fn(async () => { throw new TypeError('fetch failed'); }),
      getUser: vi.fn(async () => ({ data: { user: null }, error: { message: 'upstream', status: 503 } })),
    });
    const admin = fakeSupabaseAdmin(vi.fn(async () => { throw new TypeError('fetch failed'); }));
    const port = createSupabaseAuthPort({ auth, admin });
    expect(await port.sendSignInLink(EMAIL, 'https://riksdagsmonitor.com/api/auth-callback')).toEqual({ ok: false, reason: 'unavailable' });
    expect(await port.verifySignInLink('hash-1')).toEqual({ ok: false, reason: 'unavailable' });
    expect(await port.getUser('access-token-1')).toEqual({ ok: false, reason: 'unavailable' });
    expect(await port.signOut({ accessToken: 'access-token-1' })).toEqual({ ok: false, reason: 'unavailable' });
  });
});

/* -------------------------------------------------------------------------- */
/*  Handlers                                                                  */
/* -------------------------------------------------------------------------- */

const SITE_ORIGIN = 'https://riksdagsmonitor.com';
const NOW = new Date('2026-12-04T12:00:00.000Z');

const SESSION: AuthSession = {
  accessToken: 'access-token-1',
  refreshToken: 'refresh-token-1',
  user: { id: 'user-1', email: EMAIL },
};

const REFRESHED: AuthSession = {
  accessToken: 'access-token-2',
  refreshToken: 'refresh-token-2',
  user: { id: 'user-1', email: EMAIL },
};

type FakeAuth = { [K in keyof AuthPort]: Mock<AuthPort[K]> };

/** A fake AuthPort where every call succeeds unless overridden. */
function fakeAuth(overrides: Partial<FakeAuth> = {}): FakeAuth {
  return {
    sendSignInLink: vi.fn<AuthPort['sendSignInLink']>(async () => ({ ok: true, value: null })),
    verifySignInLink: vi.fn<AuthPort['verifySignInLink']>(async () => ({ ok: true, value: { session: SESSION, isNewAccount: false } })),
    refreshSession: vi.fn<AuthPort['refreshSession']>(async () => ({ ok: true, value: REFRESHED })),
    getUser: vi.fn<AuthPort['getUser']>(async () => ({ ok: true, value: SESSION.user })),
    signOut: vi.fn<AuthPort['signOut']>(async () => ({ ok: true, value: null })),
    ...overrides,
  };
}

function makeDeps(auth: FakeAuth = fakeAuth()) {
  const signals = {
    insert: vi.fn<SignalStore['insert']>(async () => undefined),
    listSince: vi.fn<SignalStore['listSince']>(async () => []),
  };
  const logger = { error: vi.fn<Logger['error']>(), info: vi.fn<Logger['info']>() };
  const deps: AccountsDeps = { auth, signals, logger, config: { siteOrigin: SITE_ORIGIN }, now: () => NOW };
  return { deps, auth, signals, logger };
}

/** Builds a structural request (happy-dom's Web Request drops Origin and Cookie). */
function makeRequest(options: {
  method?: string;
  path: string;
  headers?: Record<string, string>;
  body?: string;
}): IncomingRequest {
  const headers = new Map(Object.entries(options.headers ?? {}).map(([key, value]) => [key.toLowerCase(), value]));
  return {
    method: options.method ?? 'GET',
    url: `${SITE_ORIGIN}${options.path}`,
    headers: { get: (name: string) => headers.get(name.toLowerCase()) ?? null },
    json: async () => JSON.parse(options.body ?? ''),
  };
}

function signInRequest(body: unknown, headers: Record<string, string> = { Origin: SITE_ORIGIN }): IncomingRequest {
  return makeRequest({ method: 'POST', path: '/api/auth-sign-in', headers, body: JSON.stringify(body) });
}

function header(result: HttpResult, name: string): string | undefined {
  return result.headers.find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1];
}

function setCookies(result: HttpResult): string[] {
  return result.headers.filter(([key]) => key.toLowerCase() === 'set-cookie').map(([, value]) => value);
}

function body(result: HttpResult): unknown {
  return result.body === null ? null : JSON.parse(result.body);
}

describe('handleSignIn', () => {
  it('answers 202 with the same body whether or not the email has an account (US8.3)', async () => {
    const { deps, auth } = makeDeps();
    const existing = await handleSignIn(signInRequest({ email: ' Reader@Example.org ' }), deps);
    const unknown = await handleSignIn(signInRequest({ email: 'new.reader@example.org' }), deps);
    expect(existing.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(existing.body).toBe(unknown.body);
    expect(auth.sendSignInLink.mock.calls[0][0]).toBe(EMAIL);
  });

  it('rejects an invalid email or a malformed body with 400 invalid_email', async () => {
    const { deps, auth } = makeDeps();
    for (const email of ['not-an-email', '', 42, `${'a'.repeat(250)}@example.org`]) {
      const result = await handleSignIn(signInRequest({ email }), deps);
      expect(result.status).toBe(400);
      expect(body(result)).toEqual({ error: 'invalid_email' });
    }
    const malformed = makeRequest({ method: 'POST', path: '/api/auth-sign-in', headers: { Origin: SITE_ORIGIN }, body: '{' });
    expect(body(await handleSignIn(malformed, deps))).toEqual({ error: 'invalid_email' });
    expect(auth.sendSignInLink).not.toHaveBeenCalled();
  });

  it('rejects a missing or foreign Origin with 403 forbidden_origin, and other methods with 405', async () => {
    const { deps, auth } = makeDeps();
    const foreign = await handleSignIn(signInRequest({ email: EMAIL }, { Origin: 'https://evil.com' }), deps);
    const missing = await handleSignIn(signInRequest({ email: EMAIL }, {}), deps);
    const wrongMethod = await handleSignIn(makeRequest({ method: 'GET', path: '/api/auth-sign-in' }), deps);
    expect([foreign.status, missing.status, wrongMethod.status]).toEqual([403, 403, 405]);
    expect(body(foreign)).toEqual({ error: 'forbidden_origin' });
    expect(body(wrongMethod)).toEqual({ error: 'method_not_allowed' });
    expect(auth.sendSignInLink).not.toHaveBeenCalled();
  });

  it('answers 503 signin_unavailable when the provider is down, and 400 signin_failed when it refuses', async () => {
    const down = makeDeps(fakeAuth({ sendSignInLink: vi.fn<AuthPort['sendSignInLink']>(async () => ({ ok: false, reason: 'unavailable' })) }));
    const result = await handleSignIn(signInRequest({ email: EMAIL }), down.deps);
    expect(result.status).toBe(503);
    expect(body(result)).toEqual({ error: 'signin_unavailable' });
    expect(down.signals.insert).toHaveBeenCalledWith({ kind: 'sign_in_link', outcome: 'error', at: NOW });

    const refused = makeDeps(fakeAuth({ sendSignInLink: vi.fn<AuthPort['sendSignInLink']>(async () => ({ ok: false, reason: 'invalid' })) }));
    const refusedResult = await handleSignIn(signInRequest({ email: EMAIL }), refused.deps);
    expect(refusedResult.status).toBe(400);
    expect(body(refusedResult)).toEqual({ error: 'signin_failed' });
    expect(refused.signals.insert).toHaveBeenCalledWith({ kind: 'sign_in_link', outcome: 'failure', at: NOW });
  });

  it('puts only a sanitised returnTo into the email link', async () => {
    const { deps, auth } = makeDeps();
    await handleSignIn(signInRequest({ email: EMAIL, returnTo: '//evil.com/members/' }), deps);
    await handleSignIn(signInRequest({ email: EMAIL, returnTo: '/sv/members/' }), deps);
    await handleSignIn(signInRequest({ email: EMAIL }), deps);
    expect(auth.sendSignInLink.mock.calls.map((call) => call[1])).toEqual([
      `${SITE_ORIGIN}/api/auth-callback?returnTo=%2Fmembers%2F`,
      `${SITE_ORIGIN}/api/auth-callback?returnTo=%2Fsv%2Fmembers%2F`,
      `${SITE_ORIGIN}/api/auth-callback?returnTo=%2Fmembers%2F`,
    ]);
  });

  it('records a sign_in_link success signal with no email in it', async () => {
    const { deps, signals } = makeDeps();
    await handleSignIn(signInRequest({ email: EMAIL }), deps);
    expect(signals.insert).toHaveBeenCalledTimes(1);
    expect(signals.insert.mock.calls[0][0]).toEqual({ kind: 'sign_in_link', outcome: 'success', at: NOW });
  });
});

function callbackRequest(query: string): IncomingRequest {
  return makeRequest({ path: `/api/auth-callback${query}` });
}

describe('handleCallback', () => {
  it('sets both cookies and redirects 303 to the members area by default (AC8.3.1)', async () => {
    const { deps, auth, signals } = makeDeps();
    const result = await handleCallback(callbackRequest('?token_hash=hash-1&type=email'), deps);
    expect(auth.verifySignInLink).toHaveBeenCalledWith('hash-1');
    expect(result.status).toBe(303);
    expect(header(result, 'Location')).toBe(`${SITE_ORIGIN}/members/`);
    expect(header(result, 'Cache-Control')).toBe('no-store');
    expect(header(result, 'Referrer-Policy')).toBe('no-referrer');
    const cookies = setCookies(result);
    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toMatch(/^rm_access=access-token-1; Max-Age=3600; Path=\/; HttpOnly; Secure; SameSite=Lax$/);
    expect(cookies[1]).toMatch(/^rm_refresh=refresh-token-1; Max-Age=2592000; Path=\/api\/; HttpOnly; Secure; SameSite=Strict$/);
    expect(signals.insert).toHaveBeenCalledWith({ kind: 'sign_in', outcome: 'success', at: NOW });
  });

  it('redirects to a safe returnTo only, and labels a first sign-in as sign_up', async () => {
    const { deps, signals } = makeDeps(fakeAuth({
      verifySignInLink: vi.fn<AuthPort['verifySignInLink']>(async () => ({ ok: true, value: { session: SESSION, isNewAccount: true } })),
    }));
    const safe = await handleCallback(callbackRequest('?token_hash=hash-1&type=email&returnTo=%2Fsv%2Fmembers%2F'), deps);
    const unsafe = await handleCallback(callbackRequest('?token_hash=hash-1&type=email&returnTo=https%3A%2F%2Fevil.com'), deps);
    expect(header(safe, 'Location')).toBe(`${SITE_ORIGIN}/sv/members/`);
    expect(header(unsafe, 'Location')).toBe(`${SITE_ORIGIN}/members/`);
    expect(signals.insert).toHaveBeenCalledWith({ kind: 'sign_up', outcome: 'success', at: NOW });
  });

  it('sends an expired, invalid or incomplete link to sign-in with link_expired and records a failure (US8.8)', async () => {
    const { deps, auth, signals } = makeDeps(fakeAuth({
      verifySignInLink: vi.fn<AuthPort['verifySignInLink']>(async () => ({ ok: false, reason: 'expired' })),
    }));
    const expired = await handleCallback(callbackRequest('?token_hash=old&type=email'), deps);
    const missing = await handleCallback(callbackRequest('?type=email'), deps);
    for (const result of [expired, missing]) {
      expect(result.status).toBe(303);
      expect(header(result, 'Location')).toBe(`${SITE_ORIGIN}/sign-in/?error=link_expired`);
      expect(setCookies(result)).toEqual([]);
    }
    expect(auth.verifySignInLink).toHaveBeenCalledTimes(1);
    expect(signals.insert).toHaveBeenCalledWith({ kind: 'sign_in', outcome: 'failure', at: NOW });
  });

  it('redirects with signin_unavailable when the provider is down', async () => {
    const { deps, signals } = makeDeps(fakeAuth({
      verifySignInLink: vi.fn<AuthPort['verifySignInLink']>(async () => ({ ok: false, reason: 'unavailable' })),
    }));
    const result = await handleCallback(callbackRequest('?token_hash=hash-1&type=email'), deps);
    expect(header(result, 'Location')).toBe(`${SITE_ORIGIN}/sign-in/?error=signin_unavailable`);
    expect(signals.insert).toHaveBeenCalledWith({ kind: 'sign_in', outcome: 'error', at: NOW });
  });
});

const SESSION_COOKIES = 'rm_access=access-token-1; rm_refresh=refresh-token-1';

function signOutRequest(headers: Record<string, string> = { Origin: SITE_ORIGIN, Cookie: SESSION_COOKIES }): IncomingRequest {
  return makeRequest({ method: 'POST', path: '/api/auth-sign-out', headers });
}

function expectClearedCookies(result: HttpResult): void {
  const cookies = setCookies(result);
  expect(cookies).toHaveLength(2);
  expect(cookies[0]).toMatch(/^rm_access=; Max-Age=0; Path=\//);
  expect(cookies[1]).toMatch(/^rm_refresh=; Max-Age=0; Path=\/api\//);
}

describe('handleSignOut', () => {
  it('revokes the refresh token, clears both cookies and answers 204 (AC8.4.3)', async () => {
    const { deps, auth } = makeDeps();
    const result = await handleSignOut(signOutRequest(), deps);
    expect(auth.signOut).toHaveBeenCalledWith({ accessToken: 'access-token-1', refreshToken: 'refresh-token-1' });
    expect(result.status).toBe(204);
    expect(result.body).toBeNull();
    expectClearedCookies(result);
  });

  it('still clears the cookies when revoking fails or throws, and logs it', async () => {
    for (const signOut of [
      vi.fn<AuthPort['signOut']>(async () => ({ ok: false, reason: 'unavailable' })),
      vi.fn<AuthPort['signOut']>(async () => { throw new Error('boom'); }),
    ]) {
      const { deps, logger } = makeDeps(fakeAuth({ signOut }));
      const result = await handleSignOut(signOutRequest(), deps);
      expect(result.status).toBe(204);
      expectClearedCookies(result);
      expect(logger.error).toHaveBeenCalledTimes(1);
    }
  });

  it('rejects a foreign Origin with 403 and changes nothing', async () => {
    const { deps, auth } = makeDeps();
    const result = await handleSignOut(signOutRequest({ Origin: 'https://evil.com', Cookie: SESSION_COOKIES }), deps);
    expect(result.status).toBe(403);
    expect(body(result)).toEqual({ error: 'forbidden_origin' });
    expect(setCookies(result)).toEqual([]);
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});

function sessionRequest(cookie?: string): IncomingRequest {
  return makeRequest({ path: '/api/session', headers: cookie ? { Cookie: cookie } : {} });
}

describe('handleSession', () => {
  it('reports the signed-in email for a valid access token and renews the 30-day refresh cookie (AC8.3.2 data)', async () => {
    const { deps, auth } = makeDeps();
    const result = await handleSession(sessionRequest(SESSION_COOKIES), deps);
    expect(auth.getUser).toHaveBeenCalledWith('access-token-1');
    expect(result.status).toBe(200);
    expect(body(result)).toEqual({ signedIn: true, email: EMAIL });
    expect(header(result, 'Cache-Control')).toBe('no-store');
    expect(setCookies(result)).toEqual([
      'rm_refresh=refresh-token-1; Max-Age=2592000; Path=/api/; HttpOnly; Secure; SameSite=Strict',
    ]);
    expect(auth.refreshSession).not.toHaveBeenCalled();
  });

  it('refreshes an expired access token with a valid refresh token, setting new cookies (AC8.4.4)', async () => {
    const { deps, auth, signals } = makeDeps(fakeAuth({
      getUser: vi.fn<AuthPort['getUser']>(async () => ({ ok: false, reason: 'expired' })),
    }));
    const result = await handleSession(sessionRequest(SESSION_COOKIES), deps);
    expect(auth.refreshSession).toHaveBeenCalledWith('refresh-token-1');
    expect(body(result)).toEqual({ signedIn: true, email: EMAIL });
    expect(setCookies(result)).toEqual([
      'rm_access=access-token-2; Max-Age=3600; Path=/; HttpOnly; Secure; SameSite=Lax',
      'rm_refresh=refresh-token-2; Max-Age=2592000; Path=/api/; HttpOnly; Secure; SameSite=Strict',
    ]);
    expect(signals.insert).toHaveBeenCalledWith({ kind: 'session_refresh', outcome: 'success', at: NOW });

    const accessGone = makeDeps();
    const refreshedOnly = await handleSession(sessionRequest('rm_refresh=refresh-token-1'), accessGone.deps);
    expect(accessGone.auth.getUser).not.toHaveBeenCalled();
    expect(body(refreshedOnly)).toEqual({ signedIn: true, email: EMAIL });
  });

  it('signs out an expired refresh token with session_expired and cleared cookies', async () => {
    const { deps, signals } = makeDeps(fakeAuth({
      getUser: vi.fn<AuthPort['getUser']>(async () => ({ ok: false, reason: 'expired' })),
      refreshSession: vi.fn<AuthPort['refreshSession']>(async () => ({ ok: false, reason: 'expired' })),
    }));
    const result = await handleSession(sessionRequest(SESSION_COOKIES), deps);
    expect(result.status).toBe(200);
    expect(body(result)).toEqual({ signedIn: false, error: 'session_expired' });
    expectClearedCookies(result);
    expect(signals.insert).toHaveBeenCalledWith({ kind: 'session_refresh', outcome: 'failure', at: NOW });

    const accessOnly = makeDeps(fakeAuth({ getUser: vi.fn<AuthPort['getUser']>(async () => ({ ok: false, reason: 'expired' })) }));
    const expiredAccessOnly = await handleSession(sessionRequest('rm_access=access-token-1'), accessOnly.deps);
    expect(body(expiredAccessOnly)).toEqual({ signedIn: false, error: 'session_expired' });
    expectClearedCookies(expiredAccessOnly);
  });

  it('reports signed out without touching cookies when there are none', async () => {
    const { deps, auth } = makeDeps();
    const result = await handleSession(sessionRequest(), deps);
    expect(result.status).toBe(200);
    expect(body(result)).toEqual({ signedIn: false });
    expect(setCookies(result)).toEqual([]);
    expect(auth.getUser).not.toHaveBeenCalled();
    expect(auth.refreshSession).not.toHaveBeenCalled();
  });

  it('answers 503 signin_unavailable and keeps the cookies when the provider is down (NFR8)', async () => {
    const userDown = makeDeps(fakeAuth({ getUser: vi.fn<AuthPort['getUser']>(async () => ({ ok: false, reason: 'unavailable' })) }));
    const refreshDown = makeDeps(fakeAuth({
      getUser: vi.fn<AuthPort['getUser']>(async () => ({ ok: false, reason: 'expired' })),
      refreshSession: vi.fn<AuthPort['refreshSession']>(async () => ({ ok: false, reason: 'unavailable' })),
    }));
    for (const { deps } of [userDown, refreshDown]) {
      const result = await handleSession(sessionRequest(SESSION_COOKIES), deps);
      expect(result.status).toBe(503);
      expect(body(result)).toEqual({ error: 'signin_unavailable' });
      expect(setCookies(result)).toEqual([]);
    }
    expect(refreshDown.signals.insert).toHaveBeenCalledWith({ kind: 'session_refresh', outcome: 'error', at: NOW });
  });
});
