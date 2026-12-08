/**
 * @module tests/supabase/ops/signals
 * @description Unit tests for OpsSignals: recording sign-in outcomes without
 * personal data, the Supabase signal store adapter, success and error rates
 * over a window, the alert threshold and the `ops-health` handler (NFR9).
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi, type Mock } from 'vitest';
import {
  SIGNAL_KINDS,
  computeRates,
  createSupabaseSignalStore,
  evaluateAlert,
  handleOpsHealth,
  parseErrorRateThreshold,
  recordSignal,
  type OpsHealthDeps,
  type SignalOutcome,
  type SignalEvent,
  type SignalStore,
  type SupabaseSignalDbLike,
} from '../../../supabase/functions/_shared/ops/signals.js';
import type { IncomingRequest, Logger } from '../../../supabase/functions/_shared/http.js';

const NOW = new Date('2026-12-04T12:00:00.000Z');

function fakeLogger(): { error: Mock<Logger['error']>; info: Mock<Logger['info']> } {
  return { error: vi.fn<Logger['error']>(), info: vi.fn<Logger['info']>() };
}

function fakeStore(overrides: {
  insert?: Mock<SignalStore['insert']>;
  listSince?: Mock<SignalStore['listSince']>;
} = {}): { insert: Mock<SignalStore['insert']>; listSince: Mock<SignalStore['listSince']> } {
  return {
    insert: overrides.insert ?? vi.fn<SignalStore['insert']>(async () => undefined),
    listSince: overrides.listSince ?? vi.fn<SignalStore['listSince']>(async () => []),
  };
}

describe('recordSignal', () => {
  it('stores kind, outcome and time only', async () => {
    const store = fakeStore();
    const stored = await recordSignal(
      store,
      { kind: 'sign_in', outcome: 'success' },
      { now: () => NOW, logger: fakeLogger() },
    );
    expect(stored).toBe(true);
    expect(store.insert).toHaveBeenCalledTimes(1);
    expect(store.insert.mock.calls[0][0]).toEqual({ kind: 'sign_in', outcome: 'success', at: NOW });
  });

  it('rejects an unknown kind or outcome without calling the store', async () => {
    const store = fakeStore();
    const deps = { now: () => NOW, logger: fakeLogger() };
    await expect(recordSignal(store, { kind: 'password_reset', outcome: 'success' }, deps)).rejects.toThrow(RangeError);
    await expect(recordSignal(store, { kind: 'sign_in', outcome: 'maybe' }, deps)).rejects.toThrow(RangeError);
    expect(store.insert).not.toHaveBeenCalled();
  });

  it('logs a store failure and never throws it to the caller', async () => {
    const store = fakeStore({ insert: vi.fn<SignalStore['insert']>(async () => { throw new Error('db down'); }) });
    const logger = fakeLogger();
    const stored = await recordSignal(store, { kind: 'sign_in_link', outcome: 'error' }, { now: () => NOW, logger });
    expect(stored).toBe(false);
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error.mock.calls[0][1]).toMatchObject({ kind: 'sign_in_link', outcome: 'error', reason: 'db down' });
  });

  it('starts with the kinds the first migration allows; later migrations only add kinds', () => {
    // The billing migration (U6) replaces the check with the full list; its
    // own test checks that list against SIGNAL_KINDS.
    const sql = readFileSync(
      resolve(process.cwd(), 'supabase/migrations/20261204000001_accounts_signals.sql'),
      'utf8',
    );
    const match = /kind text not null check \(kind in \(([^)]+)\)\)/.exec(sql);
    expect(match).not.toBeNull();
    const sqlKinds = (match?.[1] ?? '').split(',').map((kind) => kind.trim().replace(/'/g, ''));
    expect(SIGNAL_KINDS.slice(0, sqlKinds.length)).toEqual(sqlKinds);
  });
});

/** Builds a fake Supabase client exposing `from('signal_events')`. */
function fakeSignalDb(result: {
  insertError?: { message: string } | null;
  rows?: Array<{ kind: string; outcome: string; at: string }> | null;
  selectError?: { message: string } | null;
}) {
  const insert = vi.fn(async () => ({ error: result.insertError ?? null }));
  const gte = vi.fn(async () => ({ data: result.rows ?? [], error: result.selectError ?? null }));
  const select = vi.fn(() => ({ gte }));
  const from = vi.fn(() => ({ insert, select }));
  const db: SupabaseSignalDbLike = { from };
  return { db, from, insert, select, gte };
}

describe('createSupabaseSignalStore', () => {
  it('inserts a row into signal_events with an ISO time', async () => {
    const fake = fakeSignalDb({});
    await createSupabaseSignalStore(fake.db).insert({ kind: 'sign_up', outcome: 'success', at: NOW });
    expect(fake.from).toHaveBeenCalledWith('signal_events');
    expect(fake.insert).toHaveBeenCalledWith({ kind: 'sign_up', outcome: 'success', at: NOW.toISOString() });
  });

  it('throws when the insert fails, so recordSignal can log it', async () => {
    const fake = fakeSignalDb({ insertError: { message: 'permission denied' } });
    await expect(
      createSupabaseSignalStore(fake.db).insert({ kind: 'sign_in', outcome: 'failure', at: NOW }),
    ).rejects.toThrow('permission denied');
  });

  it('lists events since a time and drops rows it does not recognise', async () => {
    const since = new Date('2026-12-04T11:00:00.000Z');
    const fake = fakeSignalDb({
      rows: [
        { kind: 'sign_in', outcome: 'success', at: '2026-12-04T11:30:00.000Z' },
        { kind: 'unknown_kind', outcome: 'success', at: '2026-12-04T11:31:00.000Z' },
      ],
    });
    const events: SignalEvent[] = await createSupabaseSignalStore(fake.db).listSince(since);
    expect(fake.select).toHaveBeenCalledWith('kind, outcome, at');
    expect(fake.gte).toHaveBeenCalledWith('at', since.toISOString());
    expect(events).toEqual([{ kind: 'sign_in', outcome: 'success', at: new Date('2026-12-04T11:30:00.000Z') }]);
  });

  it('throws when the select fails', async () => {
    const fake = fakeSignalDb({ selectError: { message: 'timeout' } });
    await expect(createSupabaseSignalStore(fake.db).listSince(NOW)).rejects.toThrow('timeout');
  });
});

/** Builds sign-in events `minutesAgo` before NOW. */
function events(outcome: SignalOutcome, count: number, minutesAgo = 5): SignalEvent[] {
  return Array.from({ length: count }, () => ({
    kind: 'sign_in' as const,
    outcome,
    at: new Date(NOW.getTime() - minutesAgo * 60_000),
  }));
}

const WINDOW = { now: NOW, windowMinutes: 60 };

describe('computeRates', () => {
  it('reports zero rates when there are no events', () => {
    expect(computeRates([], WINDOW)).toEqual({
      total: 0, successes: 0, failures: 0, errors: 0, successRate: 0, failureRate: 0, errorRate: 0,
    });
  });

  it('reports a success rate of 1 when every event succeeded', () => {
    const rates = computeRates(events('success', 4), WINDOW);
    expect(rates.total).toBe(4);
    expect(rates.successRate).toBe(1);
    expect(rates.errorRate).toBe(0);
  });

  it('splits mixed outcomes into success, failure and error rates', () => {
    const rates = computeRates([...events('success', 6), ...events('failure', 2), ...events('error', 2)], WINDOW);
    expect(rates).toEqual({
      total: 10, successes: 6, failures: 2, errors: 2, successRate: 0.6, failureRate: 0.2, errorRate: 0.2,
    });
  });

  it('ignores events outside the window', () => {
    const inside = events('error', 1, 59);
    const tooOld = events('error', 3, 61);
    const future = events('error', 2, -1);
    const rates = computeRates([...events('success', 1), ...inside, ...tooOld, ...future], WINDOW);
    expect(rates.total).toBe(2);
    expect(rates.errors).toBe(1);
  });
});

describe('evaluateAlert', () => {
  const ratesWithErrorRate = (errorRate: number) => ({ ...computeRates(events('success', 1), WINDOW), errorRate });

  it('does not alert at or below the threshold', () => {
    expect(evaluateAlert(ratesWithErrorRate(0.05), 0.05)).toBe(false);
    expect(evaluateAlert(ratesWithErrorRate(0.04), 0.05)).toBe(false);
  });

  it('alerts above the threshold, but never without events', () => {
    expect(evaluateAlert(ratesWithErrorRate(0.06), 0.05)).toBe(true);
    expect(evaluateAlert(computeRates([], WINDOW), 0)).toBe(false);
  });

  it('reads SIGNAL_ERROR_RATE_THRESHOLD as a fraction, defaulting to 0.05', () => {
    expect(parseErrorRateThreshold('0.1')).toBe(0.1);
    expect(parseErrorRateThreshold('0')).toBe(0);
    for (const invalid of [undefined, '', 'abc', '-0.1', '1.5']) {
      expect(parseErrorRateThreshold(invalid)).toBe(0.05);
    }
  });
});

const HEALTH_TOKEN = 'health-token-1';

function healthRequest(authorization?: string, method = 'GET'): IncomingRequest {
  return {
    method,
    url: 'https://riksdagsmonitor.com/api/ops-health',
    headers: { get: (name: string) => (name.toLowerCase() === 'authorization' ? authorization ?? null : null) },
    json: async () => ({}),
  };
}

function healthDeps(store = fakeStore(), healthToken = HEALTH_TOKEN) {
  const logger = fakeLogger();
  const deps: OpsHealthDeps = {
    signals: store,
    logger,
    now: () => NOW,
    config: { healthToken, errorRateThreshold: 0.05, windowMinutes: 60 },
  };
  return { deps, store, logger };
}

describe('handleOpsHealth', () => {
  it('answers 401 without a token, with a wrong token, or when no token is configured', async () => {
    const { deps, store } = healthDeps();
    for (const authorization of [undefined, 'Bearer wrong-token', `Basic ${HEALTH_TOKEN}`, HEALTH_TOKEN]) {
      const result = await handleOpsHealth(healthRequest(authorization), deps);
      expect(result.status).toBe(401);
      expect(JSON.parse(result.body ?? '')).toEqual({ error: 'unauthorized' });
    }
    const unconfigured = healthDeps(fakeStore(), '');
    expect((await handleOpsHealth(healthRequest('Bearer '), unconfigured.deps)).status).toBe(401);
    expect(store.listSince).not.toHaveBeenCalled();
  });

  it('reports the rates over the window for a valid token', async () => {
    const store = fakeStore({
      listSince: vi.fn<SignalStore['listSince']>(async () => [...events('success', 99), ...events('error', 1)]),
    });
    const { deps, logger } = healthDeps(store);
    const result = await handleOpsHealth(healthRequest(`Bearer ${HEALTH_TOKEN}`), deps);
    expect(store.listSince).toHaveBeenCalledWith(new Date(NOW.getTime() - 60 * 60_000));
    expect(result.status).toBe(200);
    expect(JSON.parse(result.body ?? '')).toMatchObject({
      windowMinutes: 60, threshold: 0.05, total: 100, successRate: 0.99, errorRate: 0.01, alert: false,
    });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('logs an error-level alert when the error rate is over the threshold', async () => {
    const store = fakeStore({
      listSince: vi.fn<SignalStore['listSince']>(async () => [...events('success', 9), ...events('error', 1)]),
    });
    const { deps, logger } = healthDeps(store);
    const result = await handleOpsHealth(healthRequest(`Bearer ${HEALTH_TOKEN}`), deps);
    expect(JSON.parse(result.body ?? '')).toMatchObject({ errorRate: 0.1, alert: true });
    expect(logger.error).toHaveBeenCalledWith('ops_alert_error_rate', expect.objectContaining({ errorRate: 0.1, threshold: 0.05 }));
  });

  it('answers 503 when the signal store cannot be read, and 405 for other methods', async () => {
    const store = fakeStore({ listSince: vi.fn<SignalStore['listSince']>(async () => { throw new Error('db down'); }) });
    const { deps, logger } = healthDeps(store);
    const result = await handleOpsHealth(healthRequest(`Bearer ${HEALTH_TOKEN}`), deps);
    expect(result.status).toBe(503);
    expect(JSON.parse(result.body ?? '')).toEqual({ error: 'signals_unavailable' });
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect((await handleOpsHealth(healthRequest(`Bearer ${HEALTH_TOKEN}`, 'POST'), deps)).status).toBe(405);
  });
});
