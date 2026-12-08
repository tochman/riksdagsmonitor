/**
 * @module supabase/functions/_shared/members/gate
 * @description MembersAccessGate (unit U8, AC8.4.1–AC8.4.4): the one check
 * in front of every members' request (`members-file`,
 * `members-briefings`), built on U1's session cookies and U6's
 * {@link resolveSession} and {@link isActive}, not a copy of them.
 *
 * - No session cookie at all (never signed in, or signed out, which clears
 *   both cookies) is `signed_out` (401), decided before any lookup
 *   (AC8.4.1, AC8.4.3).
 * - Cookies whose session can no longer be refreshed (30 days without use,
 *   U1) are `session_expired` (401), so the page can ask the reader to sign
 *   in again (AC8.4.4).
 * - A signed-in account whose subscription is not active is
 *   `subscription_ended` (403), with a link to renew on the page (AC8.4.2).
 *   `past_due` stays active until its period ends (U6 rule).
 * - Auth or the database being down is `unavailable` (503).
 *
 * Every members' answer is private and never cached
 * (`Cache-Control: private, no-store`) and carries `nosniff`; renewed
 * session cookies are passed back.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { ERROR_CODES, setCookieHeaders, type HttpResult, type IncomingRequest } from '../http.ts';
import type { AuthPort, AuthUser } from '../accounts/ports.ts';
import { readSessionCookies } from '../accounts/session-cookies.ts';
import { resolveSession } from '../billing/handlers.ts';
import { isActive } from '../billing/status.ts';
import type { SubscriptionStore } from '../billing/store.ts';

/** Stable error codes returned as `{ "error": "<code>" }`; the pages translate them. */
export const MEMBERS_ERROR_CODES = {
  signedOut: 'signed_out',
  sessionExpired: ERROR_CODES.sessionExpired,
  subscriptionEnded: 'subscription_ended',
  membersUnavailable: 'members_unavailable',
  invalidPath: 'invalid_path',
  notFound: 'not_found',
  forbiddenOrigin: ERROR_CODES.forbiddenOrigin,
  methodNotAllowed: ERROR_CODES.methodNotAllowed,
  confirmationRequired: 'confirmation_required',
  deletionUnavailable: 'deletion_unavailable',
  exportUnavailable: 'export_unavailable',
} as const;

export type MembersErrorCode = (typeof MEMBERS_ERROR_CODES)[keyof typeof MEMBERS_ERROR_CODES];

export type MembersSession =
  | { kind: 'signed_in'; user: AuthUser; cookies: string[] }
  | { kind: 'signed_out' }
  | { kind: 'session_expired' }
  | { kind: 'unavailable' };

export type MembersAccess =
  | { kind: 'allowed'; user: AuthUser; cookies: string[] }
  | { kind: 'signed_out' }
  | { kind: 'session_expired' }
  | { kind: 'subscription_ended'; cookies: string[] }
  | { kind: 'unavailable'; detail: string };

export type DeniedAccess = Exclude<MembersAccess, { kind: 'allowed' }>;

export interface GateDeps {
  auth: AuthPort;
  subscriptions: Pick<SubscriptionStore, 'findByAccount'>;
  now: () => Date;
}

/**
 * The session from U1's cookies through U6's `resolveSession`, telling
 * "never signed in or signed out" (no cookie) from "the session has ended"
 * (cookies that no longer work).
 */
export async function resolveMembersSession(request: IncomingRequest, deps: { auth: AuthPort }): Promise<MembersSession> {
  const { accessToken, refreshToken } = readSessionCookies(request.headers);
  if (!accessToken && !refreshToken) return { kind: 'signed_out' };
  const session = await resolveSession(request, deps);
  return session.kind === 'signed_out' ? { kind: 'session_expired' } : session;
}

/** Signed in with an active subscription, or why not. */
export async function checkMembersAccess(request: IncomingRequest, deps: GateDeps): Promise<MembersAccess> {
  const session = await resolveMembersSession(request, deps);
  if (session.kind === 'unavailable') return { kind: 'unavailable', detail: 'auth unavailable' };
  if (session.kind !== 'signed_in') return session;
  const stored = await deps.subscriptions.findByAccount(session.user.id);
  if (!stored.ok) return { kind: 'unavailable', detail: stored.detail };
  if (!isActive(stored.value, deps.now())) return { kind: 'subscription_ended', cookies: session.cookies };
  return { kind: 'allowed', user: session.user, cookies: session.cookies };
}

/** The headers of every members' answer: private, never cached, never sniffed. */
export function membersHeaders(contentType: string, cookies: string[] = []): Array<[string, string]> {
  return [
    ['Content-Type', contentType],
    ['Cache-Control', 'private, no-store'],
    ['X-Content-Type-Options', 'nosniff'],
    ...setCookieHeaders(cookies),
  ];
}

/** A JSON members' answer. */
export function membersResult(status: number, body: unknown, cookies: string[] = []): HttpResult {
  return { status, headers: membersHeaders('application/json; charset=utf-8', cookies), body: JSON.stringify(body) };
}

/** A JSON error with one of the stable codes. */
export function membersError(status: number, code: MembersErrorCode, headers: Array<[string, string]> = [], cookies: string[] = []): HttpResult {
  const result = membersResult(status, { error: code }, cookies);
  return { ...result, headers: [...result.headers, ...headers] };
}

/** The answer for a refused request. */
export function deniedResult(access: DeniedAccess): HttpResult {
  switch (access.kind) {
    case 'signed_out':
      return membersError(401, MEMBERS_ERROR_CODES.signedOut);
    case 'session_expired':
      return membersError(401, MEMBERS_ERROR_CODES.sessionExpired);
    case 'subscription_ended':
      return membersError(403, MEMBERS_ERROR_CODES.subscriptionEnded, [], access.cookies);
    default:
      return membersError(503, MEMBERS_ERROR_CODES.membersUnavailable);
  }
}
