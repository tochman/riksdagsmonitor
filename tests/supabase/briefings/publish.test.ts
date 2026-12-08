/**
 * @module tests/supabase/briefings/publish
 * @description Briefing data access (unit U7): inserting an issue (a re-run
 * of the same week finds the existing one), the subscribers active at a
 * given time (AC8.5.2), recording an issue's recipients as `pending`
 * deliveries, upserting a delivery per issue and account and inserting
 * alert deliveries, and listing an issue's deliveries. Every database
 * error becomes `unavailable`. Then `publishBriefing`: only the recipients
 * recorded at the first run are ever emailed, so a re-run never reaches
 * someone who subscribed after publication (AC8.5.2).
 */

import { describe, expect, it, vi } from 'vitest';
import type { RestClient, RestResult, Row } from '../../../supabase/functions/_shared/alerts/store.js';
import {
  createBriefingStore,
  createDeliveryLog,
  type BriefingIssue,
  type BriefingStore,
  type DeliveryState,
} from '../../../supabase/functions/_shared/briefings/store.js';
import { publishBriefing } from '../../../supabase/functions/_shared/briefings/publish.js';
import type { EmailMessage, SendResult } from '../../../supabase/functions/_shared/notify/resend.js';
import type { DeliveryEntry } from '../../../supabase/functions/_shared/notify/notifier.js';

const PUBLISHED = new Date('2026-12-07T08:00:00Z');

const DRAFT = {
  week: '2026-W50',
  titleEn: 'Budget week',
  titleSv: 'Budgetveckan',
  bodyEn: 'The budget passed.',
  bodySv: 'Budgeten klubbades.',
};

function issueRow(overrides: Row = {}): Row {
  return {
    id: 'issue-1',
    week: '2026-W50',
    title_en: 'Budget week',
    title_sv: 'Budgetveckan',
    body_en: 'The budget passed.',
    body_sv: 'Budgeten klubbades.',
    published_at: PUBLISHED.toISOString(),
    recipients_recorded_at: null,
    ...overrides,
  };
}

const ok = (value: Row[]): RestResult<Row[]> => ({ ok: true, value });
const fail = (code: string | null, message = 'db down'): RestResult<Row[]> => ({ ok: false, error: { status: 500, code, message } });

function fakeRest() {
  return {
    select: vi.fn<RestClient['select']>(async () => ok([])),
    insert: vi.fn<RestClient['insert']>(async () => ok([])),
    update: vi.fn<RestClient['update']>(async () => ok([])),
    remove: vi.fn<RestClient['remove']>(async () => ok([])),
  };
}

describe('briefings store', () => {
  it('inserts an issue published now; a re-run of the same week returns the existing issue', async () => {
    const rest = fakeRest();
    rest.insert.mockResolvedValueOnce(ok([issueRow()])).mockResolvedValueOnce(fail('23505', 'duplicate key'));
    rest.select.mockResolvedValueOnce(ok([issueRow({ published_at: '2026-12-07T07:00:00Z' })]));
    const store = createBriefingStore(rest);

    const first = await store.publishIssue(DRAFT, PUBLISHED);
    expect(first.ok && first.value.created).toBe(true);
    expect(first.ok && first.value.issue).toEqual({ id: 'issue-1', ...DRAFT, publishedAt: PUBLISHED, recipientsRecordedAt: null });
    expect(rest.insert.mock.calls[0]).toEqual([
      'briefing_issues',
      { week: '2026-W50', title_en: 'Budget week', title_sv: 'Budgetveckan', body_en: 'The budget passed.', body_sv: 'Budgeten klubbades.', published_at: PUBLISHED.toISOString() },
    ]);

    const again = await store.publishIssue(DRAFT, new Date('2026-12-07T09:00:00Z'));
    expect(again.ok && again.value.created).toBe(false);
    expect(again.ok && again.value.issue.publishedAt).toEqual(new Date('2026-12-07T07:00:00Z'));
    expect(rest.select.mock.calls[0][1].select).toContain('recipients_recorded_at');
  });

  it('records the recipients as pending deliveries, then marks the issue (AC8.5.2)', async () => {
    const rest = fakeRest();
    const store = createBriefingStore(rest);
    expect(await store.recordRecipients('issue-1', ['acct-1', 'acct-2'], PUBLISHED)).toEqual({ ok: true, value: null });
    const pending = (accountId: string) => ({ kind: 'briefing', template: 'briefing', account_id: accountId, issue_id: 'issue-1', status: 'pending', error_code: null, error_reason: null, attempted_at: PUBLISHED.toISOString() });
    expect(rest.insert.mock.calls[0]).toEqual(['email_deliveries', [pending('acct-1'), pending('acct-2')]]);
    expect(rest.update.mock.calls[0]).toEqual(['briefing_issues', { id: 'eq.issue-1' }, { recipients_recorded_at: PUBLISHED.toISOString() }]);
  });

  it('marks the issue when its recipient rows already exist or there are none, and fails when the rows cannot be written', async () => {
    const rest = fakeRest();
    rest.insert.mockResolvedValueOnce(fail('23505', 'duplicate key')).mockResolvedValueOnce(fail(null));
    const store = createBriefingStore(rest);
    expect(await store.recordRecipients('issue-1', ['acct-1'], PUBLISHED)).toEqual({ ok: true, value: null });
    expect(await store.recordRecipients('issue-1', [], PUBLISHED)).toEqual({ ok: true, value: null });
    expect(rest.insert).toHaveBeenCalledTimes(1);
    expect(rest.update).toHaveBeenCalledTimes(2);
    expect(await store.recordRecipients('issue-1', ['acct-1'], PUBLISHED)).toMatchObject({ ok: false, reason: 'unavailable' });
    expect(rest.update).toHaveBeenCalledTimes(2);
  });

  it('lists the subscribers active at the given time (AC8.5.2)', async () => {
    const rest = fakeRest();
    rest.select.mockResolvedValueOnce(ok([
      { account_id: 'acct-1', status: 'active', current_period_end: '2027-01-01T00:00:00Z' },
      { account_id: 'acct-2', status: 'past_due', current_period_end: '2026-12-20T00:00:00Z' },
      { account_id: 'acct-3', status: 'active', current_period_end: '2026-12-07T07:59:59Z' },
    ]));
    const result = await createBriefingStore(rest).listActiveSubscribers(PUBLISHED);
    expect(result).toEqual({ ok: true, value: ['acct-1', 'acct-2'] });
    const [table, query] = rest.select.mock.calls[0];
    expect(table).toBe('subscriptions');
    expect(query.filters).toEqual({ status: 'in.("active","trialing","past_due")', current_period_end: `gt.${PUBLISHED.toISOString()}` });
  });

  it('lists an issue’s deliveries', async () => {
    const rest = fakeRest();
    rest.select.mockResolvedValueOnce(ok([{ account_id: 'acct-1', status: 'sent' }, { account_id: 'acct-2', status: 'failed' }, { account_id: 'acct-3', status: 'pending' }]));
    expect(await createBriefingStore(rest).listDeliveries('issue-1')).toEqual({
      ok: true,
      value: [{ accountId: 'acct-1', status: 'sent' }, { accountId: 'acct-2', status: 'failed' }, { accountId: 'acct-3', status: 'pending' }],
    });
    expect(rest.select.mock.calls[0][1].filters).toEqual({ issue_id: 'eq.issue-1' });
  });

  it('upserts a briefing delivery per issue and account, and inserts an alert delivery', async () => {
    const rest = fakeRest();
    const log = createDeliveryLog(rest);
    const base = { template: 'briefing', accountId: 'acct-1', status: 'failed' as const, errorCode: 'unavailable', errorReason: 'busy', attemptedAt: PUBLISHED };
    expect(await log.record({ ...base, kind: 'briefing', issueId: 'issue-1' })).toEqual({ ok: true, value: null });
    expect(rest.insert.mock.calls[0]).toEqual([
      'email_deliveries',
      { kind: 'briefing', template: 'briefing', account_id: 'acct-1', issue_id: 'issue-1', status: 'failed', error_code: 'unavailable', error_reason: 'busy', attempted_at: PUBLISHED.toISOString() },
      { onConflict: 'issue_id,account_id', merge: true },
    ]);
    await log.record({ ...base, kind: 'alert', template: 'alert-digest', issueId: null, status: 'sent', errorCode: null, errorReason: null });
    expect(rest.insert.mock.calls[1]).toEqual([
      'email_deliveries',
      { kind: 'alert', template: 'alert-digest', account_id: 'acct-1', issue_id: null, status: 'sent', error_code: null, error_reason: null, attempted_at: PUBLISHED.toISOString() },
    ]);
  });

  it('maps database errors to unavailable', async () => {
    const rest = fakeRest();
    rest.insert.mockResolvedValue(fail(null));
    rest.select.mockResolvedValue(fail(null));
    const store = createBriefingStore(rest);
    expect(await store.publishIssue(DRAFT, PUBLISHED)).toEqual({ ok: false, reason: 'unavailable', detail: 'db down' });
    expect(await store.listActiveSubscribers(PUBLISHED)).toMatchObject({ ok: false, reason: 'unavailable' });
    expect(await store.listDeliveries('issue-1')).toMatchObject({ ok: false, reason: 'unavailable' });
    expect(await createDeliveryLog(rest).record({ kind: 'alert', template: 'alert-digest', accountId: 'acct-1', issueId: null, status: 'sent', errorCode: null, errorReason: null, attemptedAt: PUBLISHED })).toMatchObject({ ok: false, reason: 'unavailable' });
  });
});

const FILE = ['---', 'title_en: Budget week', 'title_sv: Budgetveckan', '---', '<!-- en -->', 'The budget passed.', '<!-- sv -->', 'Budgeten klubbades.'].join('\n');

/**
 * An in-memory BriefingStore and Notifier: subscribers are active until a
 * given time; deliveries are kept per account, like the unique key in
 * `email_deliveries`.
 */
function world(options: { activeUntil: Record<string, string>; failFor?: string[] }) {
  const issues = new Map<string, BriefingIssue>();
  const deliveries = new Map<string, DeliveryState>();
  const failFor = new Set(options.failFor ?? []);
  // Like `subscriptions`, this knows only when a subscription ends, not when it began.
  const activeUntil = { ...options.activeUntil };
  const addresses = new Proxy<Record<string, string>>({}, { get: (_target, id) => (typeof id === 'string' && id in activeUntil ? `${id}@example.org` : undefined) });
  const store: BriefingStore = {
    publishIssue: vi.fn(async (draft, now) => {
      const existing = issues.get(draft.week);
      if (existing) return { ok: true as const, value: { issue: existing, created: false } };
      const issue: BriefingIssue = { id: `issue-${draft.week}`, ...draft, publishedAt: now, recipientsRecordedAt: null };
      issues.set(draft.week, issue);
      return { ok: true as const, value: { issue, created: true } };
    }),
    listActiveSubscribers: vi.fn(async (at: Date) => ({
      ok: true as const,
      value: Object.entries(activeUntil).filter(([, until]) => at < new Date(until)).map(([id]) => id),
    })),
    recordRecipients: vi.fn(async (issueId: string, accountIds: string[], at: Date) => {
      for (const accountId of accountIds) if (!deliveries.has(accountId)) deliveries.set(accountId, { accountId, status: 'pending' });
      for (const issue of issues.values()) if (issue.id === issueId) issue.recipientsRecordedAt = at;
      return { ok: true as const, value: null };
    }),
    listDeliveries: vi.fn(async () => ({ ok: true as const, value: [...deliveries.values()] })),
  };
  const sent: EmailMessage[] = [];
  const send = vi.fn(async (message: EmailMessage): Promise<SendResult> => {
    sent.push(message);
    const accountId = message.to.split('@')[0];
    return failFor.has(accountId)
      ? { ok: false, code: 'unavailable', status: 503, reason: 'internal_server_error', attempts: 2 }
      : { ok: true, id: `em_${sent.length}`, attempts: 1 };
  });
  const record = vi.fn(async (entry: DeliveryEntry) => {
    deliveries.set(entry.accountId, { accountId: entry.accountId, status: entry.status });
    return { ok: true as const, value: null };
  });
  const logger = { error: vi.fn(), info: vi.fn() };
  const deps = {
    store,
    notifier: {
      email: { send },
      directory: { emailOf: async (id: string) => ({ ok: true as const, value: addresses[id] ?? null }) },
      log: { record },
      signals: { insert: vi.fn(async () => {}), listSince: vi.fn(async () => []) },
      logger,
      now: () => PUBLISHED,
    },
    logger,
    now: () => PUBLISHED,
    config: { siteOrigin: 'https://riksdagsmonitor.com' },
    sleep: async () => {},
  };
  return { deps, sent, send, record, issues, failFor, logger, activeUntil, deliveries };
}

describe('publishBriefing', () => {
  it('publishes the issue and emails it to the active subscribers (AC8.5.1)', async () => {
    const w = world({ activeUntil: { 'acct-1': '2027-01-01T00:00:00Z' } });
    const outcome = await publishBriefing({ markdown: FILE, week: '2026-W50' }, w.deps);
    expect(outcome).toEqual({ ok: true, exitCode: 0, summary: { week: '2026-W50', issueId: 'issue-2026-W50', created: true, recipients: 1, sent: 1, failed: 0, skipped: 0 } });
    expect(w.issues.get('2026-W50')?.titleSv).toBe('Budgetveckan');
    expect(w.sent[0].subject).toBe('Riksdagsmonitor weekly briefing, 2026-W50: Budget week');
    expect(w.sent[0].idempotencyKey).toBe('briefing/issue-2026-W50/acct-1');
  });

  it('emails only subscribers active at publish time, not one who lapsed before it (AC8.5.2)', async () => {
    const w = world({ activeUntil: { 'acct-1': '2027-01-01T00:00:00Z', 'acct-lapsed': '2026-12-07T07:59:59Z' } });
    await publishBriefing({ markdown: FILE, week: '2026-W50' }, w.deps);
    expect(w.sent.map((message) => message.to)).toEqual(['acct-1@example.org']);
    expect(w.deps.store.listActiveSubscribers).toHaveBeenCalledWith(PUBLISHED);
  });

  it('logs a failed send with the subscriber and reason, and exits with 2 (AC8.5.3)', async () => {
    const w = world({ activeUntil: { 'acct-1': '2027-01-01T00:00:00Z', 'acct-2': '2027-01-01T00:00:00Z' }, failFor: ['acct-2'] });
    const outcome = await publishBriefing({ markdown: FILE, week: '2026-W50' }, w.deps);
    expect(outcome).toMatchObject({ ok: true, exitCode: 2, summary: { sent: 1, failed: 1 } });
    expect(w.record).toHaveBeenCalledWith(expect.objectContaining({ accountId: 'acct-2', issueId: 'issue-2026-W50', status: 'failed', errorReason: 'internal_server_error' }));
    expect(w.logger.error).toHaveBeenCalledWith('email_send_failed', expect.objectContaining({ accountId: 'acct-2', reason: 'internal_server_error' }));
  });

  it('on a re-run, retries only the failed deliveries, against the original publication time', async () => {
    const w = world({ activeUntil: { 'acct-1': '2027-01-01T00:00:00Z', 'acct-2': '2027-01-01T00:00:00Z' }, failFor: ['acct-2'] });
    await publishBriefing({ markdown: FILE, week: '2026-W50' }, w.deps);
    w.failFor.clear();
    w.send.mockClear();
    const later = { ...w.deps, now: () => new Date('2026-12-08T08:00:00Z') };
    const outcome = await publishBriefing({ markdown: FILE, week: '2026-W50' }, later);
    expect(outcome).toMatchObject({ ok: true, exitCode: 0, summary: { created: false, sent: 1, failed: 0, skipped: 1 } });
    expect(w.send).toHaveBeenCalledTimes(1);
    expect(w.send.mock.calls[0][0].to).toBe('acct-2@example.org');
    expect(w.deps.store.listActiveSubscribers).toHaveBeenCalledTimes(1);
    expect(w.deps.store.listActiveSubscribers).toHaveBeenCalledWith(PUBLISHED);
  });

  it('on a re-run, sends nothing to someone who subscribed after publication (AC8.5.2)', async () => {
    const w = world({ activeUntil: { 'acct-1': '2027-01-01T00:00:00Z', 'acct-2': '2027-01-01T00:00:00Z' }, failFor: ['acct-2'] });
    await publishBriefing({ markdown: FILE, week: '2026-W50' }, w.deps);
    w.activeUntil['acct-new'] = '2027-01-08T00:00:00Z';
    w.failFor.clear();
    w.send.mockClear();
    const outcome = await publishBriefing({ markdown: FILE, week: '2026-W50' }, { ...w.deps, now: () => new Date('2026-12-08T08:00:00Z') });
    expect(w.send.mock.calls.map(([message]) => message.to)).toEqual(['acct-2@example.org']);
    expect(outcome).toMatchObject({ ok: true, exitCode: 0, summary: { recipients: 2, sent: 1, skipped: 1 } });
  });

  it('records every recipient as pending before the first send, so a re-run reaches those an interrupted run never tried', async () => {
    const w = world({ activeUntil: { 'acct-1': '2027-01-01T00:00:00Z', 'acct-2': '2027-01-01T00:00:00Z' } });
    w.send.mockImplementationOnce(async (message) => {
      expect(w.deps.store.recordRecipients).toHaveBeenCalledWith('issue-2026-W50', ['acct-1', 'acct-2'], PUBLISHED);
      w.sent.push(message);
      return { ok: true, id: 'em_1', attempts: 1 };
    });
    await publishBriefing({ markdown: FILE, week: '2026-W50' }, w.deps);
    // As if the run had stopped before reaching acct-2.
    w.deliveries.set('acct-2', { accountId: 'acct-2', status: 'pending' });
    w.send.mockClear();
    const outcome = await publishBriefing({ markdown: FILE, week: '2026-W50' }, w.deps);
    expect(w.send.mock.calls.map(([message]) => message.to)).toEqual(['acct-2@example.org']);
    expect(outcome).toMatchObject({ ok: true, exitCode: 0, summary: { recipients: 2, sent: 1, skipped: 1 } });
  });

  it('records the recipients late, with a warning, when an earlier run stopped before recording them', async () => {
    const w = world({ activeUntil: { 'acct-1': '2027-01-01T00:00:00Z' } });
    w.issues.set('2026-W50', { id: 'issue-2026-W50', ...DRAFT, publishedAt: PUBLISHED, recipientsRecordedAt: null });
    const outcome = await publishBriefing({ markdown: FILE, week: '2026-W50' }, w.deps);
    expect(outcome).toMatchObject({ ok: true, exitCode: 0, summary: { created: false, recipients: 1, sent: 1 } });
    expect(w.logger.error).toHaveBeenCalledWith('briefing_recipients_recorded_late', expect.objectContaining({ issueId: 'issue-2026-W50' }));
  });

  it('stops with exit code 1, before any email, when the recipients cannot be recorded', async () => {
    const w = world({ activeUntil: { 'acct-1': '2027-01-01T00:00:00Z' } });
    vi.mocked(w.deps.store.recordRecipients).mockResolvedValueOnce({ ok: false, reason: 'unavailable', detail: 'db down' });
    const outcome = await publishBriefing({ markdown: FILE, week: '2026-W50' }, w.deps);
    expect(outcome).toMatchObject({ ok: false, exitCode: 1, message: expect.stringContaining('db down') });
    expect(w.send).not.toHaveBeenCalled();
  });

  it('fails a bad file before anything is published', async () => {
    const w = world({ activeUntil: { 'acct-1': '2027-01-01T00:00:00Z' } });
    const outcome = await publishBriefing({ markdown: FILE.replace('title_sv: Budgetveckan\n', ''), week: '2026-W50' }, w.deps);
    expect(outcome).toMatchObject({ ok: false, exitCode: 1, field: 'title_sv' });
    expect(w.deps.store.publishIssue).not.toHaveBeenCalled();
    expect(w.send).not.toHaveBeenCalled();
  });

  it('stops with exit code 1 when the store is down, before any email', async () => {
    const w = world({ activeUntil: { 'acct-1': '2027-01-01T00:00:00Z' } });
    vi.mocked(w.deps.store.publishIssue).mockResolvedValueOnce({ ok: false, reason: 'unavailable', detail: 'db down' });
    const outcome = await publishBriefing({ markdown: FILE, week: '2026-W50' }, w.deps);
    expect(outcome).toMatchObject({ ok: false, exitCode: 1, message: expect.stringContaining('db down') });
    expect(w.send).not.toHaveBeenCalled();
  });
});
