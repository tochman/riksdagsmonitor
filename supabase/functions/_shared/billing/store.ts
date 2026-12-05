/**
 * @module supabase/functions/_shared/billing/store
 * @description The billing data port (unit U6) and its Supabase adapter:
 * `SubscriptionStore`, the `subscriptions` row per account, and the
 * `stripe_events` record that makes each webhook event (and each checkout
 * return) count once. Billing never creates accounts, looks them up by
 * email or issues sign-in tokens: people sign in through U1 before paying
 * (Step 18a).
 *
 * The adapter depends only on minimal structural types of the Supabase
 * client, so no npm dependency is added and tests pass a fake. Every
 * database error, thrown client error and unreadable row becomes
 * `unavailable` with the database's message as `detail` for the logs
 * (never an email), so the handlers can answer "temporarily unavailable"
 * (NFR8).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { isPlanId, type PlanId } from './plans.ts';
import { isSubscriptionStatus, type SubscriptionStatus } from './status.ts';

export type StoreResult<T> = { ok: true; value: T } | { ok: false; reason: 'unavailable'; detail: string };

/** One account's subscription, as the handlers and `isActive` see it. */
export interface SubscriptionRecord {
  accountId: string;
  planId: PlanId;
  status: SubscriptionStatus;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
}

export interface SubscriptionStore {
  findByAccount(accountId: string): Promise<StoreResult<SubscriptionRecord | null>>;
  findByCustomer(customerId: string): Promise<StoreResult<SubscriptionRecord | null>>;
  upsert(record: SubscriptionRecord, now: Date): Promise<StoreResult<null>>;
  /** Records an event id; `duplicate` when it was recorded before. */
  recordEvent(eventId: string, type: string): Promise<StoreResult<'recorded' | 'duplicate'>>;
  /** Removes an event record, so a delivery that failed half-way is processed again on retry. */
  forgetEvent(eventId: string): Promise<StoreResult<null>>;
  /** A cheap read that tells whether the database answers. */
  ping(): Promise<StoreResult<null>>;
}

export interface QueryErrorLike {
  message: string;
  code?: string;
}

export interface SubscriptionRow {
  account_id: string;
  plan_id: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  updated_at?: string;
}

type Mutation = PromiseLike<{ error: QueryErrorLike | null }>;

/** The parts of a Supabase table query builder the adapters use. */
export interface BillingTableLike {
  select(columns: string): {
    eq(column: string, value: string): {
      maybeSingle(): PromiseLike<{ data: SubscriptionRow | null; error: QueryErrorLike | null }>;
    };
    limit(count: number): PromiseLike<{ data: unknown[] | null; error: QueryErrorLike | null }>;
  };
  upsert(row: SubscriptionRow, options: { onConflict: string }): Mutation;
  insert(row: { event_id: string; type: string }): Mutation;
  delete(): { eq(column: string, value: string): Mutation };
}

export interface SupabaseBillingDbLike {
  from(table: 'subscriptions' | 'stripe_events'): BillingTableLike;
}

const SUBSCRIPTION_COLUMNS =
  'account_id, plan_id, status, current_period_end, cancel_at_period_end, stripe_customer_id, stripe_subscription_id';

/** Postgres unique-violation code: the event id is already recorded. */
const UNIQUE_VIOLATION = '23505';

function unavailable<T>(detail: string): StoreResult<T> {
  return { ok: false, reason: 'unavailable', detail };
}

/** A thrown error from the Supabase client is a network failure. */
async function guarded<T>(call: () => Promise<StoreResult<T>>): Promise<StoreResult<T>> {
  try {
    return await call();
  } catch (error) {
    return unavailable(error instanceof Error ? error.message : String(error));
  }
}

function toRow(record: SubscriptionRecord, now: Date): SubscriptionRow {
  return {
    account_id: record.accountId,
    plan_id: record.planId,
    status: record.status,
    current_period_end: record.currentPeriodEnd ? record.currentPeriodEnd.toISOString() : null,
    cancel_at_period_end: record.cancelAtPeriodEnd,
    stripe_customer_id: record.stripeCustomerId,
    stripe_subscription_id: record.stripeSubscriptionId,
    updated_at: now.toISOString(),
  };
}

function toRecord(row: SubscriptionRow): SubscriptionRecord | null {
  if (!isPlanId(row.plan_id) || !isSubscriptionStatus(row.status)) return null;
  const periodEnd = row.current_period_end ? new Date(row.current_period_end) : null;
  return {
    accountId: row.account_id,
    planId: row.plan_id,
    status: row.status,
    currentPeriodEnd: periodEnd && !Number.isNaN(periodEnd.getTime()) ? periodEnd : null,
    cancelAtPeriodEnd: row.cancel_at_period_end === true,
    stripeCustomerId: row.stripe_customer_id,
    stripeSubscriptionId: row.stripe_subscription_id,
  };
}

export function createSupabaseSubscriptionStore(db: SupabaseBillingDbLike): SubscriptionStore {
  const findBy = (column: 'account_id' | 'stripe_customer_id', value: string) =>
    guarded<SubscriptionRecord | null>(async () => {
      const { data, error } = await db.from('subscriptions').select(SUBSCRIPTION_COLUMNS).eq(column, value).maybeSingle();
      if (error) return unavailable(error.message);
      if (!data) return { ok: true, value: null };
      const record = toRecord(data);
      return record ? { ok: true, value: record } : unavailable(`unreadable subscriptions row in ${column} lookup`);
    });

  return {
    findByAccount: (accountId) => findBy('account_id', accountId),
    findByCustomer: (customerId) => findBy('stripe_customer_id', customerId),

    upsert: (record, now) =>
      guarded(async () => {
        const { error } = await db.from('subscriptions').upsert(toRow(record, now), { onConflict: 'account_id' });
        return error ? unavailable(error.message) : { ok: true, value: null };
      }),

    recordEvent: (eventId, type) =>
      guarded(async () => {
        const { error } = await db.from('stripe_events').insert({ event_id: eventId, type });
        if (!error) return { ok: true, value: 'recorded' };
        return error.code === UNIQUE_VIOLATION ? { ok: true, value: 'duplicate' } : unavailable(error.message);
      }),

    forgetEvent: (eventId) =>
      guarded(async () => {
        const { error } = await db.from('stripe_events').delete().eq('event_id', eventId);
        return error ? unavailable(error.message) : { ok: true, value: null };
      }),

    ping: () =>
      guarded(async () => {
        const { error } = await db.from('subscriptions').select('account_id').limit(1);
        return error ? unavailable(error.message) : { ok: true, value: null };
      }),
  };
}
