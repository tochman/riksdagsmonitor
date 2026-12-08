/**
 * @module supabase/functions/_shared/notify/notifier
 * @description Notifier (unit U7): sends one email to one account and
 * records the outcome.
 *
 * - The recipient is named by account id. Its address is looked up through
 *   the {@link RecipientDirectory} (Supabase Auth, service role, inside the
 *   job only) and goes nowhere but the email port.
 * - Sending goes through the `EmailPort` (`resend.ts`), which times out
 *   each attempt and retries once on 5xx or network errors.
 * - Every attempt is written to `email_deliveries` through the
 *   {@link DeliveryLog}: kind, template, account id, issue, status, error
 *   code and reason, time. Never the address or the body (AC8.10.2
 *   boundary).
 * - A failure is also logged with the account id and the reason, so the
 *   maintainer can see which subscriber was missed and why (AC8.5.3).
 * - Each send records an `email` signal through U1's `recordSignal` (NFR9):
 *   `success`, `failure` (rejected, no address) or `error` (provider or
 *   directory unavailable).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { StoreResult } from '../billing/store.ts';
import type { Logger } from '../http.ts';
import { recordSignal, type SignalOutcome, type SignalStore } from '../ops/signals.ts';
import type { RenderedEmail } from './escape.ts';
import { safeReason, type EmailPort } from './resend.ts';

export type EmailKind = 'alert' | 'briefing';

/** One email attempt as `email_deliveries` keeps it: never the address or the body. */
export interface DeliveryEntry {
  kind: EmailKind;
  template: string;
  accountId: string;
  /** The briefing issue; `null` for alerts. */
  issueId: string | null;
  status: 'sent' | 'failed';
  errorCode: string | null;
  errorReason: string | null;
  attemptedAt: Date;
}

export interface DeliveryLog {
  record(entry: DeliveryEntry): Promise<StoreResult<null>>;
}

/** Resolves an account id to its email address; `null` when it has none. */
export interface RecipientDirectory {
  emailOf(accountId: string): Promise<StoreResult<string | null>>;
}

export interface NotifierDeps {
  email: EmailPort;
  directory: RecipientDirectory;
  log: DeliveryLog;
  signals: SignalStore;
  logger: Logger;
  now: () => Date;
}

export interface Notification {
  kind: EmailKind;
  template: string;
  accountId: string;
  issueId: string | null;
  content: RenderedEmail;
  /** Makes the provider drop a repeat of a send it already accepted. */
  idempotencyKey?: string;
}

/** Failure codes: the email port's, plus `no_address` and `directory_unavailable`. */
export type NotifyResult = { status: 'sent' } | { status: 'failed'; code: string; reason: string };

const FAILURE_OUTCOMES: Readonly<Record<string, SignalOutcome>> = {
  rejected: 'failure',
  no_address: 'failure',
};

async function finish(notification: Notification, result: NotifyResult, deps: NotifierDeps): Promise<NotifyResult> {
  const failed = result.status === 'failed' ? result : null;
  const logged = await deps.log.record({
    kind: notification.kind,
    template: notification.template,
    accountId: notification.accountId,
    issueId: notification.issueId,
    status: result.status,
    errorCode: failed?.code ?? null,
    errorReason: failed?.reason ?? null,
    attemptedAt: deps.now(),
  });
  if (!logged.ok) deps.logger.error('email_delivery_log_failed', { accountId: notification.accountId, kind: notification.kind, detail: logged.detail });
  if (failed) {
    deps.logger.error('email_send_failed', {
      kind: notification.kind,
      template: notification.template,
      accountId: notification.accountId,
      code: failed.code,
      reason: failed.reason,
    });
  }
  const outcome: SignalOutcome = failed ? (FAILURE_OUTCOMES[failed.code] ?? 'error') : 'success';
  await recordSignal(deps.signals, { kind: 'email', outcome }, deps);
  return result;
}

export async function notify(notification: Notification, deps: NotifierDeps): Promise<NotifyResult> {
  const address = await deps.directory.emailOf(notification.accountId);
  if (!address.ok) return finish(notification, { status: 'failed', code: 'directory_unavailable', reason: safeReason(address.detail) }, deps);
  if (!address.value) return finish(notification, { status: 'failed', code: 'no_address', reason: 'account has no email address' }, deps);
  const sent = await deps.email.send({
    to: address.value,
    subject: notification.content.subject,
    html: notification.content.html,
    text: notification.content.text,
    ...(notification.idempotencyKey ? { idempotencyKey: notification.idempotencyKey } : {}),
  });
  const result: NotifyResult = sent.ok ? { status: 'sent' } : { status: 'failed', code: sent.code, reason: sent.reason };
  return finish(notification, result, deps);
}

/** The parts of `fetch` the directory uses; Web `fetch` satisfies it. */
export type DirectoryFetch = (
  url: string,
  init: { method: 'GET'; headers: Record<string, string>; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

const DIRECTORY_TIMEOUT_MS = 10_000;

/**
 * Supabase Auth's admin API (`GET /auth/v1/admin/users/<id>`) with the
 * service-role key. Used by the GitHub Actions jobs only; a deleted user is
 * `null`.
 */
export function createAuthAdminDirectory(config: { url: string; serviceRoleKey: string; fetch: DirectoryFetch }): RecipientDirectory {
  const base = `${config.url.replace(/\/+$/, '')}/auth/v1/admin/users/`;
  return {
    async emailOf(accountId) {
      try {
        const response = await config.fetch(`${base}${encodeURIComponent(accountId)}`, {
          method: 'GET',
          headers: { apikey: config.serviceRoleKey, Authorization: `Bearer ${config.serviceRoleKey}`, Accept: 'application/json' },
          signal: AbortSignal.timeout(DIRECTORY_TIMEOUT_MS),
        });
        if (response.status === 404) return { ok: true, value: null };
        if (!response.ok) return { ok: false, reason: 'unavailable', detail: `HTTP ${response.status}` };
        const user = (await response.json()) as { email?: unknown } | null;
        return { ok: true, value: typeof user?.email === 'string' && user.email !== '' ? user.email : null };
      } catch (error) {
        return { ok: false, reason: 'unavailable', detail: error instanceof Error ? error.message : String(error) };
      }
    },
  };
}
