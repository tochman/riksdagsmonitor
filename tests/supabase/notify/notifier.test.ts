/**
 * @module tests/supabase/notify/notifier
 * @description The Notifier (unit U7): a successful send is logged as
 * `sent` with an `email` success signal; a failed one is logged with the
 * subscriber's account id and the reason, and an `email` failure signal is
 * recorded (AC8.5.3); an account without an address is not sent to; a
 * failed log write is reported; and nothing in the delivery log, the
 * signals or the log lines contains an email address. The Supabase Auth
 * directory resolves an account id to its address inside the job only.
 */

import { describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../../supabase/functions/_shared/http.js';
import type { SignalStore } from '../../../supabase/functions/_shared/ops/signals.js';
import type { EmailPort } from '../../../supabase/functions/_shared/notify/resend.js';
import {
  createAuthAdminDirectory,
  notify,
  type DeliveryLog,
  type Notification,
  type RecipientDirectory,
} from '../../../supabase/functions/_shared/notify/notifier.js';

const NOW = new Date('2026-12-07T08:00:00Z');

const NOTIFICATION: Notification = {
  kind: 'briefing',
  template: 'briefing',
  accountId: 'acct-1',
  issueId: 'issue-1',
  content: { subject: 'Weekly briefing', html: '<p>Hi</p>', text: 'Hi' },
  idempotencyKey: 'briefing/issue-1/acct-1',
};

function setup(email: EmailPort['send'], address: string | null = 'reader@example.org') {
  const deps = {
    email: { send: vi.fn(email) },
    directory: { emailOf: vi.fn<RecipientDirectory['emailOf']>(async () => ({ ok: true as const, value: address })) },
    log: { record: vi.fn<DeliveryLog['record']>(async () => ({ ok: true as const, value: null })) },
    signals: { insert: vi.fn<SignalStore['insert']>(async () => {}), listSince: vi.fn<SignalStore['listSince']>(async () => []) },
    logger: { error: vi.fn<Logger['error']>(), info: vi.fn<Logger['info']>() },
    now: () => NOW,
  };
  return deps;
}

function everythingRecorded(deps: ReturnType<typeof setup>): string {
  return JSON.stringify([deps.log.record.mock.calls, deps.signals.insert.mock.calls, deps.logger.error.mock.calls, deps.logger.info.mock.calls]);
}

describe('notify', () => {
  it('sends to the account’s address and logs it as sent, with an email success signal', async () => {
    const deps = setup(async () => ({ ok: true, id: 'em_1', attempts: 1 }));
    expect(await notify(NOTIFICATION, deps)).toEqual({ status: 'sent' });
    expect(deps.email.send).toHaveBeenCalledWith({ to: 'reader@example.org', subject: 'Weekly briefing', html: '<p>Hi</p>', text: 'Hi', idempotencyKey: 'briefing/issue-1/acct-1' });
    expect(deps.log.record).toHaveBeenCalledWith({
      kind: 'briefing', template: 'briefing', accountId: 'acct-1', issueId: 'issue-1', status: 'sent', errorCode: null, errorReason: null, attemptedAt: NOW,
    });
    expect(deps.signals.insert).toHaveBeenCalledWith({ kind: 'email', outcome: 'success', at: NOW });
  });

  it('logs a failure with the account id and reason, and records an email signal (AC8.5.3)', async () => {
    const deps = setup(async () => ({ ok: false, code: 'unavailable', status: 503, reason: 'internal_server_error: busy', attempts: 2 }));
    expect(await notify(NOTIFICATION, deps)).toEqual({ status: 'failed', code: 'unavailable', reason: 'internal_server_error: busy' });
    expect(deps.log.record).toHaveBeenCalledWith(expect.objectContaining({ accountId: 'acct-1', status: 'failed', errorCode: 'unavailable', errorReason: 'internal_server_error: busy' }));
    expect(deps.logger.error).toHaveBeenCalledWith('email_send_failed', expect.objectContaining({ accountId: 'acct-1', code: 'unavailable', reason: 'internal_server_error: busy' }));
    expect(deps.signals.insert).toHaveBeenCalledWith({ kind: 'email', outcome: 'error', at: NOW });
  });

  it('does not send when the account has no address, and logs it as failed', async () => {
    const deps = setup(async () => ({ ok: true, id: 'em_1', attempts: 1 }), null);
    expect(await notify(NOTIFICATION, deps)).toEqual({ status: 'failed', code: 'no_address', reason: 'account has no email address' });
    expect(deps.email.send).not.toHaveBeenCalled();
    expect(deps.signals.insert).toHaveBeenCalledWith({ kind: 'email', outcome: 'failure', at: NOW });
  });

  it('reports a delivery log that cannot be written, without changing the result', async () => {
    const deps = setup(async () => ({ ok: true, id: 'em_1', attempts: 1 }));
    deps.log.record.mockResolvedValueOnce({ ok: false, reason: 'unavailable', detail: 'db down' });
    expect(await notify(NOTIFICATION, deps)).toEqual({ status: 'sent' });
    expect(deps.logger.error).toHaveBeenCalledWith('email_delivery_log_failed', { accountId: 'acct-1', kind: 'briefing', detail: 'db down' });
  });

  it('never writes an email address to the log, the signals or the log lines', async () => {
    for (const send of [
      async () => ({ ok: true as const, id: 'em_1', attempts: 1 }),
      async () => ({ ok: false as const, code: 'rejected' as const, status: 422, reason: 'validation_error: bad [address]', attempts: 1 }),
    ]) {
      const deps = setup(send);
      await notify(NOTIFICATION, deps);
      expect(everythingRecorded(deps)).not.toContain('@');
    }
  });
});

describe('createAuthAdminDirectory', () => {
  it('reads the address through the service role; a missing user has none; an outage is unavailable', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ id: 'acct-1', email: 'reader@example.org' }) })
      .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({ msg: 'User not found' }) })
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({ msg: 'down' }) });
    const directory = createAuthAdminDirectory({ url: 'https://project.supabase.example', serviceRoleKey: 'service-key', fetch: fetchFn });
    expect(await directory.emailOf('acct-1')).toEqual({ ok: true, value: 'reader@example.org' });
    expect(fetchFn.mock.calls[0][0]).toBe('https://project.supabase.example/auth/v1/admin/users/acct-1');
    expect(fetchFn.mock.calls[0][1].headers).toMatchObject({ apikey: 'service-key', Authorization: 'Bearer service-key' });
    expect(await directory.emailOf('gone')).toEqual({ ok: true, value: null });
    expect(await directory.emailOf('acct-3')).toEqual({ ok: false, reason: 'unavailable', detail: 'HTTP 500' });
  });
});
