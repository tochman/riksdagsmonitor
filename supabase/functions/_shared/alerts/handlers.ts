/**
 * @module supabase/functions/_shared/alerts/handlers
 * @description The saved-searches API behind `/api/saved-searches`
 * (unit U7, AC8.12.1). The homepage's "Save this search" button posts here;
 * U8's members' area lists and deletes through it.
 *
 * - `GET` lists the signed-in account's searches with the number of items
 *   in the last alert (`newItems`) and its day (`lastDigestOn`).
 * - `POST { query, language }` saves one. The query is normalised like U3's
 *   `normaliseText` and must be 2 to 200 characters; the language is `sv`
 *   or else `en`. A duplicate returns the existing row (200); a new one
 *   answers 201; the 26th is 409 `too_many_searches`.
 * - `DELETE ?id=<uuid>` deletes one of the account's own searches (204).
 *   Another account's id, a missing id and a malformed one all answer 404
 *   `not_found`, so ids reveal nothing.
 *
 * Every call needs a signed-in session (401 `session_expired`, through U6's
 * {@link resolveSession} over U1's cookies and `AuthPort`) and an active
 * subscription (403 `subscription_ended`, U6's `isActive`). POST and DELETE
 * also need the site's Origin (403 `forbidden_origin`, U1's
 * `hasAllowedOrigin`). A database or auth outage answers 503
 * `alerts_unavailable`. Results are never cached (`jsonResult`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import {
  ERROR_CODES,
  hasAllowedOrigin,
  jsonResult,
  setCookieHeaders,
  type HttpResult,
  type IncomingRequest,
  type Logger,
} from '../http.ts';
import type { AuthPort, AuthUser } from '../accounts/ports.ts';
import { resolveSession } from '../billing/handlers.ts';
import { isActive } from '../billing/status.ts';
import type { SubscriptionStore } from '../billing/store.ts';
import { MAX_SAVED_SEARCHES, type AlertLanguage, type SavedSearch, type SavedSearchStore } from './store.ts';

/** Stable error codes returned as `{ "error": "<code>" }`; the pages translate them. */
export const ALERT_ERROR_CODES = {
  sessionExpired: ERROR_CODES.sessionExpired,
  forbiddenOrigin: ERROR_CODES.forbiddenOrigin,
  methodNotAllowed: ERROR_CODES.methodNotAllowed,
  subscriptionEnded: 'subscription_ended',
  invalidQuery: 'invalid_query',
  tooManySearches: 'too_many_searches',
  notFound: 'not_found',
  alertsUnavailable: 'alerts_unavailable',
} as const;

export type AlertErrorCode = (typeof ALERT_ERROR_CODES)[keyof typeof ALERT_ERROR_CODES];

export const MIN_QUERY_LENGTH = 2;
export const MAX_QUERY_LENGTH = 200;

export interface SavedSearchDeps {
  auth: AuthPort;
  subscriptions: Pick<SubscriptionStore, 'findByAccount'>;
  store: SavedSearchStore;
  logger: Logger;
  now: () => Date;
  config: { siteOrigin: string };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The same normalisation as U3's `normaliseText` in
 * `src/browser/shared/analytics/search.ts` (Swedish case folding, collapsed
 * whitespace). Deno cannot import that browser module, so it is repeated
 * here and a test keeps the two identical.
 */
export function normaliseQuery(value: string): string {
  return value.normalize('NFC').toLocaleLowerCase('sv').replace(/\s+/g, ' ').trim();
}

/** `sv` stays Swedish; every other page language gets English alerts. */
export function alertLanguage(value: unknown): AlertLanguage {
  return value === 'sv' ? 'sv' : 'en';
}

function alertError(status: number, code: AlertErrorCode, extra: Record<string, unknown> = {}, headers: Array<[string, string]> = []): HttpResult {
  return jsonResult(status, { error: code, ...extra }, headers);
}

function unavailable(deps: SavedSearchDeps, detail: string): HttpResult {
  deps.logger.error('saved_searches_unavailable', { detail });
  return alertError(503, ALERT_ERROR_CODES.alertsUnavailable);
}

/** A saved search as the pages see it; never the account id. */
function view(search: SavedSearch): Record<string, unknown> {
  return {
    id: search.id,
    query: search.query,
    language: search.language,
    createdAt: search.createdAt.toISOString(),
    newItems: search.newItemIds.length,
    lastDigestOn: search.lastDigestOn,
  };
}

async function readSaveBody(request: IncomingRequest): Promise<{ query: string; language: AlertLanguage } | null> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const { query, language } = parsed as Record<string, unknown>;
  if (typeof query !== 'string') return null;
  const normalised = normaliseQuery(query);
  if (normalised.length < MIN_QUERY_LENGTH || normalised.length > MAX_QUERY_LENGTH) return null;
  return { query: normalised, language: alertLanguage(language) };
}

type Access = { ok: true; user: AuthUser; cookies: string[] } | { ok: false; result: HttpResult };

/** Signed in and active, or the answer to give instead. */
async function checkAccess(request: IncomingRequest, deps: SavedSearchDeps): Promise<Access> {
  const session = await resolveSession(request, deps);
  if (session.kind === 'signed_out') return { ok: false, result: alertError(401, ALERT_ERROR_CODES.sessionExpired) };
  if (session.kind === 'unavailable') return { ok: false, result: unavailable(deps, 'auth unavailable') };
  const subscription = await deps.subscriptions.findByAccount(session.user.id);
  if (!subscription.ok) return { ok: false, result: unavailable(deps, subscription.detail) };
  if (!isActive(subscription.value, deps.now())) {
    return { ok: false, result: alertError(403, ALERT_ERROR_CODES.subscriptionEnded, {}, setCookieHeaders(session.cookies)) };
  }
  return { ok: true, user: session.user, cookies: session.cookies };
}

async function list(deps: SavedSearchDeps, access: { user: AuthUser; cookies: string[] }): Promise<HttpResult> {
  const searches = await deps.store.listByAccount(access.user.id);
  if (!searches.ok) return unavailable(deps, searches.detail);
  return jsonResult(200, { limit: MAX_SAVED_SEARCHES, searches: searches.value.map(view) }, setCookieHeaders(access.cookies));
}

async function save(request: IncomingRequest, deps: SavedSearchDeps, access: { user: AuthUser; cookies: string[] }): Promise<HttpResult> {
  const input = await readSaveBody(request);
  const cookies = setCookieHeaders(access.cookies);
  if (!input) return alertError(400, ALERT_ERROR_CODES.invalidQuery, {}, cookies);
  const saved = await deps.store.save({ accountId: access.user.id, ...input }, deps.now());
  if (!saved.ok) return unavailable(deps, saved.detail);
  if (saved.value.kind === 'limit') return alertError(409, ALERT_ERROR_CODES.tooManySearches, { limit: MAX_SAVED_SEARCHES }, cookies);
  return jsonResult(saved.value.kind === 'created' ? 201 : 200, { search: view(saved.value.search) }, cookies);
}

async function remove(request: IncomingRequest, deps: SavedSearchDeps, access: { user: AuthUser; cookies: string[] }): Promise<HttpResult> {
  const id = new URL(request.url).searchParams.get('id') ?? '';
  const cookies = setCookieHeaders(access.cookies);
  if (!UUID.test(id)) return alertError(404, ALERT_ERROR_CODES.notFound, {}, cookies);
  const removed = await deps.store.deleteOwned(access.user.id, id);
  if (!removed.ok) return unavailable(deps, removed.detail);
  if (removed.value === 'not_found') return alertError(404, ALERT_ERROR_CODES.notFound, {}, cookies);
  return { status: 204, headers: [['Cache-Control', 'no-store'], ...cookies], body: null };
}

export async function handleSavedSearches(request: IncomingRequest, deps: SavedSearchDeps): Promise<HttpResult> {
  const method = request.method;
  if (method !== 'GET' && method !== 'POST' && method !== 'DELETE') {
    return alertError(405, ALERT_ERROR_CODES.methodNotAllowed, {}, [['Allow', 'GET, POST, DELETE']]);
  }
  if (method !== 'GET' && !hasAllowedOrigin(request, deps.config.siteOrigin)) return alertError(403, ALERT_ERROR_CODES.forbiddenOrigin);
  const access = await checkAccess(request, deps);
  if (!access.ok) return access.result;
  if (method === 'GET') return list(deps, access);
  if (method === 'POST') return save(request, deps, access);
  return remove(request, deps, access);
}
