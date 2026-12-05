/**
 * @module tests/supabase/billing/store
 * @description Unit tests for the billing store adapter (unit U6) with a
 * fake Supabase client: the subscription row upsert and lookups, the
 * one-time event record, every database error turned into `unavailable`
 * (NFR8), and that the module offers no account directory (Step 18a).
 */

import { describe, it, expect, vi } from 'vitest';
import {
  createSupabaseSubscriptionStore,
  type BillingTableLike,
  type SubscriptionRecord,
  type SubscriptionRow,
  type SupabaseBillingDbLike,
} from '../../../supabase/functions/_shared/billing/store.js';

const NOW = new Date('2026-12-05T12:00:00.000Z');
const PERIOD_END = new Date('2027-01-05T12:00:00.000Z');

const RECORD: SubscriptionRecord = {
  accountId: 'user-1',
  planId: 'monthly',
  status: 'active',
  currentPeriodEnd: PERIOD_END,
  cancelAtPeriodEnd: false,
  stripeCustomerId: 'cus_test_1',
  stripeSubscriptionId: 'sub_test_1',
};

const ROW: SubscriptionRow = {
  account_id: 'user-1',
  plan_id: 'monthly',
  status: 'active',
  current_period_end: PERIOD_END.toISOString(),
  cancel_at_period_end: false,
  stripe_customer_id: 'cus_test_1',
  stripe_subscription_id: 'sub_test_1',
};

interface FakeDbOptions {
  row?: SubscriptionRow | null;
  selectError?: { message: string } | null;
  upsertError?: { message: string } | null;
  insertError?: { message: string; code?: string } | null;
}

/** A fake Supabase client recording every call on `subscriptions` and `stripe_events`. */
function fakeDb(options: FakeDbOptions = {}) {
  const maybeSingle = vi.fn(async () => ({ data: options.row ?? null, error: options.selectError ?? null }));
  const eq = vi.fn(() => ({ maybeSingle }));
  const limit = vi.fn(async () => ({ data: [], error: options.selectError ?? null }));
  const select = vi.fn(() => ({ eq, limit }));
  const upsert = vi.fn(async () => ({ error: options.upsertError ?? null }));
  const insert = vi.fn(async () => ({ error: options.insertError ?? null }));
  const deleteEq = vi.fn(async () => ({ error: null }));
  const remove = vi.fn(() => ({ eq: deleteEq }));
  const table: BillingTableLike = { select, upsert, insert, delete: remove };
  const from = vi.fn(() => table);
  const db: SupabaseBillingDbLike = { from };
  return { db, from, select, eq, maybeSingle, limit, upsert, insert, remove, deleteEq };
}

describe('createSupabaseSubscriptionStore', () => {
  it('upserts the row by account with the update time', async () => {
    const fake = fakeDb();
    const result = await createSupabaseSubscriptionStore(fake.db).upsert(RECORD, NOW);
    expect(result).toEqual({ ok: true, value: null });
    expect(fake.from).toHaveBeenCalledWith('subscriptions');
    expect(fake.upsert).toHaveBeenCalledWith({ ...ROW, updated_at: NOW.toISOString() }, { onConflict: 'account_id' });
  });

  it('finds a row by account and by Stripe customer id, mapping it to a record', async () => {
    const fake = fakeDb({ row: ROW });
    const store = createSupabaseSubscriptionStore(fake.db);
    expect(await store.findByAccount('user-1')).toEqual({ ok: true, value: RECORD });
    expect(fake.eq).toHaveBeenLastCalledWith('account_id', 'user-1');
    expect(await store.findByCustomer('cus_test_1')).toEqual({ ok: true, value: RECORD });
    expect(fake.eq).toHaveBeenLastCalledWith('stripe_customer_id', 'cus_test_1');

    const none = await createSupabaseSubscriptionStore(fakeDb({ row: null }).db).findByCustomer('cus_test_9');
    expect(none).toEqual({ ok: true, value: null });
  });

  it('records an event id once and reports a repeat as a duplicate', async () => {
    const fresh = fakeDb();
    expect(await createSupabaseSubscriptionStore(fresh.db).recordEvent('evt_test_1', 'invoice.payment_failed')).toEqual({ ok: true, value: 'recorded' });
    expect(fresh.from).toHaveBeenCalledWith('stripe_events');
    expect(fresh.insert).toHaveBeenCalledWith({ event_id: 'evt_test_1', type: 'invoice.payment_failed' });

    const repeat = fakeDb({ insertError: { message: 'duplicate key value violates unique constraint', code: '23505' } });
    expect(await createSupabaseSubscriptionStore(repeat.db).recordEvent('evt_test_1', 'invoice.payment_failed')).toEqual({ ok: true, value: 'duplicate' });

    const forget = fakeDb();
    expect(await createSupabaseSubscriptionStore(forget.db).forgetEvent('evt_test_1')).toEqual({ ok: true, value: null });
    expect(forget.deleteEq).toHaveBeenCalledWith('event_id', 'evt_test_1');
  });

  it('turns database errors, thrown errors and unreadable rows into "unavailable"', async () => {
    const down = createSupabaseSubscriptionStore(fakeDb({
      selectError: { message: 'connection refused' },
      upsertError: { message: 'connection refused' },
      insertError: { message: 'timeout' },
    }).db);
    expect(await down.findByAccount('user-1')).toMatchObject({ ok: false, reason: 'unavailable' });
    expect(await down.upsert(RECORD, NOW)).toMatchObject({ ok: false, reason: 'unavailable', detail: 'connection refused' });
    expect(await down.recordEvent('evt_test_1', 'x')).toMatchObject({ ok: false, reason: 'unavailable' });
    expect(await down.ping()).toMatchObject({ ok: false, reason: 'unavailable' });

    const thrown = fakeDb();
    thrown.maybeSingle.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect(await createSupabaseSubscriptionStore(thrown.db).findByAccount('user-1')).toMatchObject({ ok: false, reason: 'unavailable' });

    const corrupt = fakeDb({ row: { ...ROW, status: 'someday' } });
    expect(await createSupabaseSubscriptionStore(corrupt.db).findByAccount('user-1')).toMatchObject({ ok: false, reason: 'unavailable' });
  });
});

describe('no account directory (Step 18a)', () => {
  it('the store module offers no way to create accounts, look them up by email or issue sign-in tokens', async () => {
    const store: Record<string, unknown> = await import('../../../supabase/functions/_shared/billing/store.js');
    expect(Object.keys(store)).toEqual(['createSupabaseSubscriptionStore']);
  });
});
