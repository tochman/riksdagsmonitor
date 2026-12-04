/**
 * @module supabase/functions/_shared/accounts/handlers
 * @description AccountSession request handlers behind `/api/auth-sign-in`,
 * `/api/auth-callback`, `/api/auth-sign-out` and `/api/session` (US8.3,
 * US8.4, US8.8). Sign-in is by email link; the site keeps no passwords and
 * stores only the email in the Supabase Auth user. State-changing calls
 * require the site `Origin`; errors use the stable codes in `ERROR_CODES`;
 * every sign-in and sign-up outcome is recorded as an ops signal without
 * personal data. Supabase and the signal store are injected, so the
 * handlers are tested with fakes.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  ERROR_CODES,
  errorMessage,
  errorResult,
  hasAllowedOrigin,
  jsonResult,
  methodNotAllowed,
  safeReturnPath,
  setCookieHeaders,
  type HttpResult,
  type IncomingRequest,
  type Logger,
} from '../http.ts';
import { recordSignal, type SignalKind, type SignalOutcome, type SignalStore } from '../ops/signals.ts';
import type { AuthPort } from './ports.ts';
import { buildRefreshCookie, buildSessionCookies, clearSessionCookies, readSessionCookies } from './session-cookies.ts';

export interface AccountsDeps {
  auth: AuthPort;
  signals: SignalStore;
  logger: Logger;
  config: { siteOrigin: string };
  now: () => Date;
}

const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normaliseEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) return null;
  return email;
}

async function readSignInBody(request: IncomingRequest): Promise<{ email: string | null; returnTo: string }> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return { email: null, returnTo: safeReturnPath(null) };
  }
  const record = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  const returnTo = typeof record.returnTo === 'string' ? record.returnTo : null;
  return { email: normaliseEmail(record.email), returnTo: safeReturnPath(returnTo) };
}

function signal(deps: AccountsDeps, kind: SignalKind, outcome: SignalOutcome): Promise<boolean> {
  return recordSignal(deps.signals, { kind, outcome }, deps);
}

/** 303 to a path on the site; the callback URL carries a token, so no referrer. */
function redirect(deps: AccountsDeps, path: string, cookies: string[] = []): HttpResult {
  return {
    status: 303,
    headers: [
      ['Location', `${deps.config.siteOrigin}${path}`],
      ['Cache-Control', 'no-store'],
      ['Referrer-Policy', 'no-referrer'],
      ...setCookieHeaders(cookies),
    ],
    body: null,
  };
}

function sessionExpired(): HttpResult {
  return jsonResult(200, { signedIn: false, error: ERROR_CODES.sessionExpired }, setCookieHeaders(clearSessionCookies()));
}

/**
 * `POST /api/auth-sign-in` with `{ email, returnTo? }`. Answers 202 with the
 * same body whether or not the email has an account (US8.3); the email link
 * carries only a sanitised same-site `returnTo`.
 */
export async function handleSignIn(request: IncomingRequest, deps: AccountsDeps): Promise<HttpResult> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  if (!hasAllowedOrigin(request, deps.config.siteOrigin)) return errorResult(403, ERROR_CODES.forbiddenOrigin);
  const { email, returnTo } = await readSignInBody(request);
  if (!email) return errorResult(400, ERROR_CODES.invalidEmail);
  const redirectTo = `${deps.config.siteOrigin}/api/auth-callback?returnTo=${encodeURIComponent(returnTo)}`;
  const sent = await deps.auth.sendSignInLink(email, redirectTo);
  if (sent.ok) {
    await signal(deps, 'sign_in_link', 'success');
    return jsonResult(202, { status: 'sent' });
  }
  if (sent.reason === 'unavailable') {
    await signal(deps, 'sign_in_link', 'error');
    return errorResult(503, ERROR_CODES.signinUnavailable);
  }
  await signal(deps, 'sign_in_link', 'failure');
  return errorResult(400, ERROR_CODES.signinFailed);
}

/**
 * `GET /api/auth-callback?token_hash=…&returnTo=…`, the email link target.
 * A valid link sets both session cookies and redirects to the safe
 * `returnTo` (AC8.3.1); otherwise it redirects to the sign-in page with
 * `link_expired` or `signin_unavailable` (US8.8).
 */
export async function handleCallback(request: IncomingRequest, deps: AccountsDeps): Promise<HttpResult> {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get('token_hash');
  const returnTo = safeReturnPath(url.searchParams.get('returnTo'));
  if (!tokenHash) {
    await signal(deps, 'sign_in', 'failure');
    return redirect(deps, `/sign-in/?error=${ERROR_CODES.linkExpired}`);
  }
  const verified = await deps.auth.verifySignInLink(tokenHash);
  if (!verified.ok) {
    const unavailable = verified.reason === 'unavailable';
    await signal(deps, 'sign_in', unavailable ? 'error' : 'failure');
    const code = unavailable ? ERROR_CODES.signinUnavailable : ERROR_CODES.linkExpired;
    return redirect(deps, `/sign-in/?error=${code}`);
  }
  await signal(deps, verified.value.isNewAccount ? 'sign_up' : 'sign_in', 'success');
  return redirect(deps, returnTo, buildSessionCookies(verified.value.session));
}

/**
 * `POST /api/auth-sign-out`. Revokes the refresh token and always clears both
 * cookies, even when revoking fails (AC8.4.3).
 */
export async function handleSignOut(request: IncomingRequest, deps: AccountsDeps): Promise<HttpResult> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  if (!hasAllowedOrigin(request, deps.config.siteOrigin)) return errorResult(403, ERROR_CODES.forbiddenOrigin);
  const tokens = readSessionCookies(request.headers);
  if (tokens.accessToken || tokens.refreshToken) {
    try {
      const revoked = await deps.auth.signOut(tokens);
      if (!revoked.ok) deps.logger.error('sign_out_revoke_failed', { reason: revoked.reason });
    } catch (error) {
      deps.logger.error('sign_out_revoke_failed', { reason: errorMessage(error) });
    }
  }
  return { status: 204, headers: [['Cache-Control', 'no-store'], ...setCookieHeaders(clearSessionCookies())], body: null };
}

/**
 * `GET /api/session`, called by the page frame. A valid access token gives
 * the signed-in email and renews the 30-day refresh cookie; an expired one is
 * refreshed; an expired refresh token ends the session (AC8.4.4). When
 * Supabase is down it answers 503 and keeps the cookies (NFR8).
 */
export async function handleSession(request: IncomingRequest, deps: AccountsDeps): Promise<HttpResult> {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  const { accessToken, refreshToken } = readSessionCookies(request.headers);
  if (!accessToken && !refreshToken) return jsonResult(200, { signedIn: false });
  if (accessToken) {
    const user = await deps.auth.getUser(accessToken);
    if (user.ok) {
      const renewed = refreshToken ? [buildRefreshCookie(refreshToken)] : [];
      return jsonResult(200, { signedIn: true, email: user.value.email }, setCookieHeaders(renewed));
    }
    if (user.reason === 'unavailable') return errorResult(503, ERROR_CODES.signinUnavailable);
  }
  return refreshToken ? refreshSessionResult(refreshToken, deps) : sessionExpired();
}

async function refreshSessionResult(refreshToken: string, deps: AccountsDeps): Promise<HttpResult> {
  const refreshed = await deps.auth.refreshSession(refreshToken);
  if (refreshed.ok) {
    await signal(deps, 'session_refresh', 'success');
    const cookies = setCookieHeaders(buildSessionCookies(refreshed.value));
    return jsonResult(200, { signedIn: true, email: refreshed.value.user.email }, cookies);
  }
  if (refreshed.reason === 'unavailable') {
    await signal(deps, 'session_refresh', 'error');
    return errorResult(503, ERROR_CODES.signinUnavailable);
  }
  await signal(deps, 'session_refresh', 'failure');
  return sessionExpired();
}
