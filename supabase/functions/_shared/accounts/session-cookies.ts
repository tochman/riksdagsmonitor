/**
 * @module supabase/functions/_shared/accounts/session-cookies
 * @description The two session cookies (US8.4, NFR5):
 * - `rm_access`: the Supabase access token, HttpOnly, Secure, SameSite=Lax,
 *   Path=/, one hour; the members' access check (U8) verifies it.
 * - `rm_refresh`: the refresh token, HttpOnly, Secure, SameSite=Strict,
 *   Path=/api/, 30 days; renewed by every `/api/session` call, so 30 days
 *   without use ends the session (AC8.4.4).
 * Clearing sets both to empty with Max-Age=0 on the same paths (AC8.4.3).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { parseCookies, serializeCookie, type HeaderReader } from '../http.ts';

export const ACCESS_COOKIE = 'rm_access';
export const REFRESH_COOKIE = 'rm_refresh';
export const ACCESS_MAX_AGE_SECONDS = 60 * 60;
export const REFRESH_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export function buildAccessCookie(accessToken: string, maxAge = ACCESS_MAX_AGE_SECONDS): string {
  return serializeCookie(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge,
  });
}

export function buildRefreshCookie(refreshToken: string, maxAge = REFRESH_MAX_AGE_SECONDS): string {
  return serializeCookie(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'Strict',
    path: '/api/',
    maxAge,
  });
}

export function buildSessionCookies(tokens: { accessToken: string; refreshToken: string }): string[] {
  return [buildAccessCookie(tokens.accessToken), buildRefreshCookie(tokens.refreshToken)];
}

export function clearSessionCookies(): string[] {
  return [buildAccessCookie('', 0), buildRefreshCookie('', 0)];
}

export function readSessionCookies(headers: HeaderReader): { accessToken?: string; refreshToken?: string } {
  const cookies = parseCookies(headers.get('Cookie'));
  return {
    accessToken: cookies.get(ACCESS_COOKIE) || undefined,
    refreshToken: cookies.get(REFRESH_COOKIE) || undefined,
  };
}
