/**
 * @module tests/scripts/send-alerts
 * @description The nightly saved-search alerts job (unit U7), with fake
 * ports and a small search index: one email per saved search per day
 * listing its new items (AC8.12.2, AC8.12.3), a re-run the same day sends
 * nothing, a lapsed subscriber and a deleted search get nothing (AC8.12.4),
 * an email failure is logged and the run carries on, and the exit code
 * reports failures. The CLI checks its secrets and wires the real adapters
 * over one `fetch`.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { SearchIndexFile } from '../../src/browser/shared/analytics/search.js';
import type { AlertStore, SavedSearch } from '../../supabase/functions/_shared/alerts/store.js';
import type { SubscriptionState } from '../../supabase/functions/_shared/billing/status.js';
import type { EmailMessage, SendResult } from '../../supabase/functions/_shared/notify/resend.js';
import { sendAlerts } from '../../scripts/send-alerts/index.js';
import { runSendAlertsCli, type JobFetch } from '../../scripts/send-alerts/cli.js';

const FIXTURE = resolve(process.cwd(), 'tests/fixtures/email-alerts/search-index.json');
const INDEX = JSON.parse(readFileSync(FIXTURE, 'utf8')) as SearchIndexFile;
const NOW = new Date('2026-12-06T05:00:00Z');
const ACTIVE: SubscriptionState = { status: 'active', currentPeriodEnd: new Date('2027-01-01T00:00:00Z'), cancelAtPeriodEnd: false };
const LAPSED: SubscriptionState = { status: 'canceled', currentPeriodEnd: new Date('2026-12-01T00:00:00Z'), cancelAtPeriodEnd: false };

function search(id: string, accountId: string, query: string, language: 'en' | 'sv' = 'en'): SavedSearch {
  return {
    id,
    accountId,
    query,
    language,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    lastMatchedAt: new Date('2026-12-05T05:00:00Z'),
    lastDigestOn: null,
    newItemIds: [],
  };
}

/** An in-memory AlertStore and Notifier. */
function world(options: { searches: SavedSearch[]; subscriptions: Record<string, SubscriptionState>; deleted?: string[]; failFor?: string[] }) {
  const searches = new Map(options.searches.map((s) => [s.id, { ...s }]));
  const digests = new Map<string, { searchId: string; status: string }>();
  const deleted = new Set(options.deleted ?? []);
  const failFor = new Set(options.failFor ?? []);
  const store: AlertStore = {
    listCandidates: vi.fn(async () => ({
      ok: true as const,
      value: [...searches.values()].map((s) => ({ search: { ...s }, subscription: options.subscriptions[s.accountId] ?? null })),
    })),
    claimDigest: vi.fn(async (input) => {
      if (deleted.has(input.searchId)) return { ok: true as const, value: { kind: 'gone' as const } };
      const key = `${input.searchId}/${input.digestOn}`;
      if ([...digests.values()].some((d) => `${d.searchId}/${input.digestOn}` === key)) return { ok: true as const, value: { kind: 'exists' as const } };
      const digestId = `digest-${digests.size + 1}`;
      digests.set(digestId, { searchId: input.searchId, status: 'pending' });
      return { ok: true as const, value: { kind: 'claimed' as const, digestId } };
    }),
    completeDigest: vi.fn(async (input) => {
      digests.set(input.digestId, { searchId: input.searchId, status: input.status });
      const s = searches.get(input.searchId);
      if (s && input.status === 'sent') Object.assign(s, { lastMatchedAt: input.matchedAt, lastDigestOn: input.digestOn, newItemIds: input.itemIds });
      return { ok: true as const, value: null };
    }),
  };
  const sent: EmailMessage[] = [];
  const send = vi.fn(async (message: EmailMessage): Promise<SendResult> => {
    sent.push(message);
    return failFor.has(message.to) ? { ok: false, code: 'rejected', status: 422, reason: 'validation_error', attempts: 1 } : { ok: true, id: `em_${sent.length}`, attempts: 1 };
  });
  const logger = { error: vi.fn(), info: vi.fn() };
  const signals = { insert: vi.fn(async () => {}), listSince: vi.fn(async () => []) };
  const deps = {
    store,
    index: INDEX,
    now: () => NOW,
    logger,
    siteOrigin: 'https://riksdagsmonitor.com',
    sleep: async () => {},
    notifier: {
      email: { send },
      directory: { emailOf: async (id: string) => ({ ok: true as const, value: `${id}@example.org` }) },
      log: { record: vi.fn(async () => ({ ok: true as const, value: null })) },
      signals,
      logger,
      now: () => NOW,
    },
  };
  return { deps, sent, searches, digests, logger, signals };
}

describe('sendAlerts', () => {
  it('sends one email per saved search per day, listing its new items, and moves the window forward (AC8.12.2, AC8.12.3)', async () => {
    const w = world({ searches: [search('s1', 'acct-1', 'budget'), search('s2', 'acct-2', 'skatt', 'sv')], subscriptions: { 'acct-1': ACTIVE, 'acct-2': ACTIVE } });
    const outcome = await sendAlerts(w.deps);
    expect(outcome).toEqual({ ok: true, exitCode: 0, summary: { candidates: 2, digests: 2, sent: 2, failed: 0, skipped: 0 } });
    expect(w.sent.map((m) => m.to)).toEqual(['acct-1@example.org', 'acct-2@example.org']);
    expect(w.sent[0].subject).toBe('New for your saved search "budget": 2 items');
    expect(w.sent[0].html).toContain('FiU1 Statens budget 2027');
    expect(w.sent[0].html).not.toContain('FiU2 Budget for older years');
    expect(w.sent[1].subject).toBe('Nytt i din sparade sökning "skatt": 1 träff');
    expect(w.sent[0].idempotencyKey).toBe('alert/digest-1');
    expect(w.searches.get('s1')).toMatchObject({ lastDigestOn: '2026-12-06', newItemIds: ['document:D', 'vote:A'] });
    expect(w.signals.insert).toHaveBeenCalledWith({ kind: 'alert', outcome: 'success', at: NOW });
  });

  it('sends nothing on a re-run the same day', async () => {
    const w = world({ searches: [search('s1', 'acct-1', 'budget')], subscriptions: { 'acct-1': ACTIVE } });
    await sendAlerts(w.deps);
    w.sent.length = 0;
    const again = await sendAlerts(w.deps);
    expect(again).toMatchObject({ ok: true, exitCode: 0, summary: { sent: 0, failed: 0 } });
    expect(w.sent).toEqual([]);
  });

  it('gives a lapsed subscriber and a deleted search nothing (AC8.12.4)', async () => {
    const w = world({
      searches: [search('s1', 'acct-lapsed', 'budget'), search('s2', 'acct-1', 'budget')],
      subscriptions: { 'acct-lapsed': LAPSED, 'acct-1': ACTIVE },
      deleted: ['s2'],
    });
    const outcome = await sendAlerts(w.deps);
    expect(outcome).toMatchObject({ ok: true, exitCode: 0, summary: { digests: 1, sent: 0, skipped: 1 } });
    expect(w.sent).toEqual([]);
  });

  it('logs an email failure, carries on with the next search, and exits with 2', async () => {
    const w = world({
      searches: [search('s1', 'acct-1', 'budget'), search('s2', 'acct-2', 'budget')],
      subscriptions: { 'acct-1': ACTIVE, 'acct-2': ACTIVE },
      failFor: ['acct-1@example.org'],
    });
    const outcome = await sendAlerts(w.deps);
    expect(outcome).toMatchObject({ ok: true, exitCode: 2, summary: { sent: 1, failed: 1 } });
    expect(w.sent).toHaveLength(2);
    expect(w.logger.error).toHaveBeenCalledWith('email_send_failed', expect.objectContaining({ accountId: 'acct-1', reason: 'validation_error' }));
    expect([...w.digests.values()].map((d) => d.status)).toEqual(['failed', 'sent']);
    expect(w.searches.get('s1')?.lastDigestOn).toBeNull();
  });

  it('stops with exit code 1 when the saved searches cannot be loaded', async () => {
    const w = world({ searches: [], subscriptions: {} });
    vi.mocked(w.deps.store.listCandidates).mockResolvedValueOnce({ ok: false, reason: 'unavailable', detail: 'db down' });
    expect(await sendAlerts(w.deps)).toEqual({ ok: false, exitCode: 1, message: 'saved searches unavailable: db down' });
  });
});

const ENV = {
  SUPABASE_URL: 'https://project.supabase.example',
  SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  RESEND_API_KEY: 're_test_key',
  EMAIL_FROM: 'Riksdagsmonitor <briefings@example.org>',
  SITE_ORIGIN: 'https://riksdagsmonitor.com',
};

function jsonReply(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

describe('runSendAlertsCli', () => {
  it('refuses to run without its secrets, naming the missing one', async () => {
    const stderr = vi.fn();
    const fetchFn = vi.fn<JobFetch>();
    const code = await runSendAlertsCli([], { env: { ...ENV, RESEND_API_KEY: '' }, fetch: fetchFn, readFile: async () => '{}', now: () => NOW, stdout: vi.fn(), stderr });
    expect(code).toBe(1);
    expect(stderr).toHaveBeenCalledWith(expect.stringContaining('RESEND_API_KEY'));
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('wires the REST, auth and Resend adapters over fetch and reads the index file', async () => {
    const searchRow = { id: 's1', account_id: 'acct-1', query: 'skatt', language: 'en', created_at: '2026-12-01T00:00:00Z', last_matched_at: '2026-12-05T05:00:00Z', last_digest_on: null, new_item_ids: [] };
    const fetchFn = vi.fn<JobFetch>(async (url, init) => {
      if (url.startsWith('https://api.resend.com/')) return jsonReply(200, { id: 'em_1' });
      if (url.includes('/auth/v1/admin/users/acct-1')) return jsonReply(200, { id: 'acct-1', email: 'reader@example.org' });
      if (url.includes('/rest/v1/saved_searches') && init.method === 'GET') return jsonReply(200, [searchRow]);
      if (url.includes('/rest/v1/subscriptions')) return jsonReply(200, [{ account_id: 'acct-1', status: 'active', current_period_end: '2027-01-01T00:00:00Z', cancel_at_period_end: false }]);
      if (url.includes('/rest/v1/alert_digests') && init.method === 'POST') return jsonReply(201, [{ id: 'digest-1' }]);
      return jsonReply(200, []);
    });
    const readFile = vi.fn(async () => readFileSync(FIXTURE, 'utf8'));
    const stdout = vi.fn();
    const code = await runSendAlertsCli(['--index', 'tests/fixtures/email-alerts/search-index.json'], { env: ENV, fetch: fetchFn, readFile, now: () => NOW, stdout, stderr: vi.fn(), sleep: async () => {} });
    expect(code).toBe(0);
    expect(readFile).toHaveBeenCalledWith('tests/fixtures/email-alerts/search-index.json');
    const resendCalls = fetchFn.mock.calls.filter(([url]) => url.startsWith('https://api.resend.com/'));
    expect(resendCalls).toHaveLength(1);
    expect(JSON.parse(resendCalls[0][1].body ?? '{}')).toMatchObject({ to: ['reader@example.org'], from: ENV.EMAIL_FROM });
    expect(stdout).toHaveBeenCalledWith(expect.stringContaining('"sent":1'));
    expect(stdout.mock.calls.flat().join('\n')).not.toContain('@example.org"');
  });

  it('fails with exit code 1 when the index file cannot be read', async () => {
    const stderr = vi.fn();
    const code = await runSendAlertsCli([], { env: ENV, fetch: vi.fn<JobFetch>(), readFile: async () => { throw new Error('ENOENT'); }, now: () => NOW, stdout: vi.fn(), stderr });
    expect(code).toBe(1);
    expect(stderr).toHaveBeenCalledWith(expect.stringContaining('data/search-index.json'));
  });
});
