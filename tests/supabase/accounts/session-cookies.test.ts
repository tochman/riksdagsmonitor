/**
 * @module tests/supabase/accounts/session-cookies
 * @description Unit tests for the two session cookies: their security
 * attributes, lifetimes, clearing and reading (US8.4 AC8.4.3, AC8.4.4; NFR5).
 */

import { describe, it, expect } from 'vitest';
import {
  ACCESS_COOKIE,
  ACCESS_MAX_AGE_SECONDS,
  REFRESH_COOKIE,
  REFRESH_MAX_AGE_SECONDS,
  buildAccessCookie,
  buildRefreshCookie,
  buildSessionCookies,
  clearSessionCookies,
  readSessionCookies,
} from '../../../supabase/functions/_shared/accounts/session-cookies.js';

/** Splits a Set-Cookie value into its name=value pair and attribute list. */
function attributes(setCookie: string): { pair: string; attrs: string[] } {
  const [pair, ...attrs] = setCookie.split('; ');
  return { pair, attrs };
}

function headersWithCookie(cookie: string | null) {
  return { get: (name: string) => (name.toLowerCase() === 'cookie' ? cookie : null) };
}

describe('session cookies', () => {
  it('names the cookies and fixes their lifetimes at one hour and 30 days', () => {
    expect(ACCESS_COOKIE).toBe('rm_access');
    expect(REFRESH_COOKIE).toBe('rm_refresh');
    expect(ACCESS_MAX_AGE_SECONDS).toBe(3600);
    expect(REFRESH_MAX_AGE_SECONDS).toBe(2592000);
  });

  it('builds the access cookie as HttpOnly, Secure, SameSite=Lax, Path=/ for one hour', () => {
    const { pair, attrs } = attributes(buildAccessCookie('access-token-1'));
    expect(pair).toBe('rm_access=access-token-1');
    expect(attrs).toEqual(['Max-Age=3600', 'Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax']);
  });

  it('builds the refresh cookie as HttpOnly, Secure, SameSite=Strict, Path=/api/ for 30 days', () => {
    const { pair, attrs } = attributes(buildRefreshCookie('refresh-token-1'));
    expect(pair).toBe('rm_refresh=refresh-token-1');
    expect(attrs).toEqual(['Max-Age=2592000', 'Path=/api/', 'HttpOnly', 'Secure', 'SameSite=Strict']);
  });

  it('builds both cookies for a session, access first', () => {
    expect(buildSessionCookies({ accessToken: 'access-token-1', refreshToken: 'refresh-token-1' })).toEqual([
      buildAccessCookie('access-token-1'),
      buildRefreshCookie('refresh-token-1'),
    ]);
  });

  it('clears both cookies with Max-Age=0 on the same paths', () => {
    const [access, refresh] = clearSessionCookies().map(attributes);
    expect(access.pair).toBe('rm_access=');
    expect(access.attrs).toContain('Max-Age=0');
    expect(access.attrs).toContain('Path=/');
    expect(refresh.pair).toBe('rm_refresh=');
    expect(refresh.attrs).toContain('Max-Age=0');
    expect(refresh.attrs).toContain('Path=/api/');
  });

  it('reads the tokens from the Cookie header and ignores empty or missing ones', () => {
    expect(readSessionCookies(headersWithCookie('theme=dark; rm_access=access-token-1; rm_refresh=refresh-token-1'))).toEqual({
      accessToken: 'access-token-1',
      refreshToken: 'refresh-token-1',
    });
    expect(readSessionCookies(headersWithCookie('rm_access=; rm_refresh=refresh-token-1'))).toEqual({
      accessToken: undefined,
      refreshToken: 'refresh-token-1',
    });
    expect(readSessionCookies(headersWithCookie(null))).toEqual({ accessToken: undefined, refreshToken: undefined });
  });
});
