/**
 * @module supabase/functions/_shared/privacy/delete
 * @description Account deletion (unit U8, PersonalDataRequests, AC8.10.4).
 * {@link deleteAccount} runs three steps, in this order:
 *
 * 1. Cancel the Stripe subscription at once (U6's `StripePort`), when the
 *    account has one that is still running. If Stripe fails, nothing is
 *    deleted, so nobody is billed for an account that no longer exists.
 * 2. Delete the auth user. The foreign keys cascade to the subscription,
 *    saved searches, alert digests and email deliveries. A user that is
 *    already gone (a replayed request) answers `signed_out`.
 * 3. Remove the account's own files from the members' store (none today).
 *    The account is already gone at this point, so a failure here is
 *    logged, not reported to the reader.
 *
 * Stripe keeps its own billing records, as the law requires; the privacy
 * page (U4) says so.
 *
 * {@link handleAccountDelete} serves it at `POST /api/account-delete` with
 * the body `{ "confirm": "DELETE" }`: the site's Origin (403), a signed-in
 * session (401) and the typed confirmation (400) come first. Success
 * clears both session cookies (U1).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { hasAllowedOrigin, type HttpResult, type IncomingRequest, type Logger } from '../http.ts';
import type { AuthPort } from '../accounts/ports.ts';
import { clearSessionCookies } from '../accounts/session-cookies.ts';
import { MEMBERS_ERROR_CODES, membersError, membersResult, resolveMembersSession } from '../members/gate.ts';
import type { SubscriptionStore } from '../billing/store.ts';
import type { SubscriptionStatus } from '../billing/status.ts';
import type { StripePort } from '../billing/stripe.ts';
import type { MembersStorage } from '../members/storage.ts';
import type { PrivacyStore } from './store.ts';

export type DeletionOutcome =
  | { kind: 'deleted'; filesRemoved: number | null }
  | { kind: 'signed_out' }
  | { kind: 'stripe_unavailable'; detail: string }
  | { kind: 'unavailable'; detail: string };

export interface DeletionPorts {
  subscriptions: Pick<SubscriptionStore, 'findByAccount'>;
  stripe: Pick<StripePort, 'cancelSubscription'>;
  privacy: Pick<PrivacyStore, 'deleteUser'>;
  storage: Pick<MembersStorage, 'removeAccountFiles'>;
  logger: Logger;
}

/** Statuses after which Stripe bills nothing more, so there is nothing to cancel. */
const ENDED: ReadonlySet<SubscriptionStatus> = new Set(['canceled', 'incomplete_expired']);

export async function deleteAccount(accountId: string, ports: DeletionPorts): Promise<DeletionOutcome> {
  const stored = await ports.subscriptions.findByAccount(accountId);
  if (!stored.ok) return { kind: 'unavailable', detail: stored.detail };
  const subscriptionId = stored.value?.stripeSubscriptionId;
  if (stored.value && subscriptionId && !ENDED.has(stored.value.status)) {
    const cancelled = await ports.stripe.cancelSubscription(subscriptionId);
    if (!cancelled.ok) return { kind: 'stripe_unavailable', detail: `stripe ${cancelled.reason} (${cancelled.status})` };
  }
  const deleted = await ports.privacy.deleteUser(accountId);
  if (!deleted.ok) return { kind: 'unavailable', detail: deleted.detail };
  if (deleted.value === 'not_found') return { kind: 'signed_out' };
  const removed = await ports.storage.removeAccountFiles(accountId);
  if (!removed.ok) {
    ports.logger.error('account_delete_files_failed', { detail: removed.detail });
    return { kind: 'deleted', filesRemoved: null };
  }
  return { kind: 'deleted', filesRemoved: removed.value };
}

export interface DeleteDeps extends DeletionPorts {
  auth: AuthPort;
  config: { siteOrigin: string };
}

/** The confirmation the reader types in the dialog, exactly. */
export const DELETE_CONFIRMATION = 'DELETE';

async function hasConfirmation(request: IncomingRequest): Promise<boolean> {
  try {
    const body: unknown = await request.json();
    return typeof body === 'object' && body !== null && (body as Record<string, unknown>).confirm === DELETE_CONFIRMATION;
  } catch {
    return false;
  }
}

/** `POST /api/account-delete` with `{ "confirm": "DELETE" }`. */
export async function handleAccountDelete(request: IncomingRequest, deps: DeleteDeps): Promise<HttpResult> {
  if (request.method !== 'POST') return membersError(405, MEMBERS_ERROR_CODES.methodNotAllowed, [['Allow', 'POST']]);
  if (!hasAllowedOrigin(request, deps.config.siteOrigin)) return membersError(403, MEMBERS_ERROR_CODES.forbiddenOrigin);
  const session = await resolveMembersSession(request, deps);
  if (session.kind === 'signed_out') return membersError(401, MEMBERS_ERROR_CODES.signedOut);
  if (session.kind === 'session_expired') return membersError(401, MEMBERS_ERROR_CODES.sessionExpired);
  if (session.kind === 'unavailable') {
    deps.logger.error('account_delete_unavailable', { detail: 'auth unavailable' });
    return membersError(503, MEMBERS_ERROR_CODES.deletionUnavailable);
  }
  if (!(await hasConfirmation(request))) return membersError(400, MEMBERS_ERROR_CODES.confirmationRequired, [], session.cookies);
  const outcome = await deleteAccount(session.user.id, deps);
  switch (outcome.kind) {
    case 'deleted':
      deps.logger.info('account_deleted', { accountId: session.user.id, filesRemoved: outcome.filesRemoved });
      return membersResult(200, { deleted: true }, clearSessionCookies());
    case 'signed_out':
      return membersError(401, MEMBERS_ERROR_CODES.signedOut, [], clearSessionCookies());
    default:
      deps.logger.error('account_delete_unavailable', { reason: outcome.kind, detail: outcome.detail });
      return membersError(503, MEMBERS_ERROR_CODES.deletionUnavailable, [], session.cookies);
  }
}
