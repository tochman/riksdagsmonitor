/**
 * @module supabase/functions/_shared/privacy/export
 * @description The personal-data download (unit U8, PersonalDataRequests,
 * AC8.10.3). {@link buildExport} gathers everything the site stores about
 * the signed-in reader into one JSON document:
 *
 * - the account (email, created date) from Supabase Auth;
 * - the subscription row (plan, status, period end, Stripe ids; card
 *   details never reach the site, so there are none);
 * - saved searches, alert digests (the item ids sent) and email deliveries
 *   (kind, status, time);
 * - signal events tied to the account: always none, because
 *   `signal_events` holds no account id.
 *
 * One store read per table in `ACCOUNT_TABLES`, each filtered to the
 * account, so nothing of another account is included.
 *
 * {@link handleAccountExport} serves it at `GET /api/account-export` to the
 * signed-in reader only (no subscription needed: lapsed readers have data
 * too), as the attachment `riksdagsmonitor-data.json`, never cached.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { HttpResult, IncomingRequest, Logger } from '../http.ts';
import type { AuthPort } from '../accounts/ports.ts';
import type { StoreResult } from '../billing/store.ts';
import type { Row } from '../alerts/store.ts';
import { MEMBERS_ERROR_CODES, membersError, membersHeaders, resolveMembersSession } from '../members/gate.ts';
import type { AccountTable, PrivacyStore } from './store.ts';

export const EXPORT_FILENAME = 'riksdagsmonitor-data.json';

export interface ExportDocument {
  format: 'riksdagsmonitor-personal-data';
  version: 1;
  generatedAt: string;
  account: { email: string; createdAt: string | null };
  subscription: Row | null;
  savedSearches: Row[];
  alertDigests: Row[];
  emailDeliveries: Row[];
  /** Signal events are never tied to an account (they hold no account id). */
  signalEvents: [];
  notes: string[];
}

const NOTES = [
  'Card details are entered on the payment provider\'s page and never reach this site, so none are included.',
  'Sign-in and payment events are counted without an account id, so none are tied to this account.',
];

async function readTables(accountId: string, store: PrivacyStore): Promise<StoreResult<Record<AccountTable, Row[]>>> {
  const tables: AccountTable[] = ['subscriptions', 'saved_searches', 'alert_digests', 'email_deliveries'];
  const results = await Promise.all(tables.map((table) => store.readTable(table, accountId)));
  const rows: Partial<Record<AccountTable, Row[]>> = {};
  for (const [index, result] of results.entries()) {
    if (!result.ok) return result;
    rows[tables[index]] = result.value;
  }
  return { ok: true, value: rows as Record<AccountTable, Row[]> };
}

/** The reader's data, or `null` when the account no longer exists. */
export async function buildExport(accountId: string, store: PrivacyStore, now: Date): Promise<StoreResult<ExportDocument | null>> {
  const account = await store.readAccount(accountId);
  if (!account.ok) return account;
  if (!account.value) return { ok: true, value: null };
  const tables = await readTables(accountId, store);
  if (!tables.ok) return tables;
  return {
    ok: true,
    value: {
      format: 'riksdagsmonitor-personal-data',
      version: 1,
      generatedAt: now.toISOString(),
      account: { email: account.value.email, createdAt: account.value.createdAt },
      subscription: tables.value.subscriptions[0] ?? null,
      savedSearches: tables.value.saved_searches,
      alertDigests: tables.value.alert_digests,
      emailDeliveries: tables.value.email_deliveries,
      signalEvents: [],
      notes: NOTES,
    },
  };
}

export interface ExportDeps {
  auth: AuthPort;
  store: PrivacyStore;
  logger: Logger;
  now: () => Date;
}

/** `GET /api/account-export`: the signed-in reader's data as a JSON attachment. */
export async function handleAccountExport(request: IncomingRequest, deps: ExportDeps): Promise<HttpResult> {
  if (request.method !== 'GET') return membersError(405, MEMBERS_ERROR_CODES.methodNotAllowed, [['Allow', 'GET']]);
  const session = await resolveMembersSession(request, deps);
  if (session.kind === 'signed_out') return membersError(401, MEMBERS_ERROR_CODES.signedOut);
  if (session.kind === 'session_expired') return membersError(401, MEMBERS_ERROR_CODES.sessionExpired);
  if (session.kind === 'unavailable') {
    deps.logger.error('account_export_unavailable', { detail: 'auth unavailable' });
    return membersError(503, MEMBERS_ERROR_CODES.exportUnavailable);
  }
  const built = await buildExport(session.user.id, deps.store, deps.now());
  if (!built.ok) {
    deps.logger.error('account_export_unavailable', { detail: built.detail });
    return membersError(503, MEMBERS_ERROR_CODES.exportUnavailable, [], session.cookies);
  }
  if (!built.value) return membersError(401, MEMBERS_ERROR_CODES.signedOut);
  deps.logger.info('account_export_served', { accountId: session.user.id });
  return {
    status: 200,
    headers: [
      ...membersHeaders('application/json; charset=utf-8', session.cookies),
      ['Content-Disposition', `attachment; filename="${EXPORT_FILENAME}"`],
    ],
    body: JSON.stringify(built.value, null, 2),
  };
}
