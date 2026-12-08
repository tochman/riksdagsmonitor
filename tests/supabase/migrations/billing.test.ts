/**
 * @module tests/supabase/migrations/billing
 * @description Contract test for the billing migration (unit U6): the
 * `subscriptions` and `stripe_events` tables, their check constraints, the
 * cascade from `auth.users`, the unique Stripe ids, row-level security with
 * nothing granted to the public roles, no email or card column (AC8.10.2
 * boundary), the service-role-only email lookup, and the extended
 * `signal_events` kind check matching `SIGNAL_KINDS` (NFR9 parity).
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { SIGNAL_KINDS } from '../../../supabase/functions/_shared/ops/signals.js';

const MIGRATION_PATH = resolve(process.cwd(), 'supabase/migrations/20261205000001_billing.sql');

const STRIPE_STATUSES = [
  'incomplete',
  'incomplete_expired',
  'trialing',
  'active',
  'past_due',
  'canceled',
  'unpaid',
  'paused',
];

/** Reads the migration, drops `--` comments and collapses whitespace. */
function loadNormalisedSql(): string {
  const raw = readFileSync(MIGRATION_PATH, 'utf8');
  return raw
    .split('\n')
    .map((line) => line.replace(/--.*$/, ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

/** Returns the body of `create table ... public.<name> ( ... );`. */
function tableBody(sql: string, name: string): string {
  const match = new RegExp(`create table (?:if not exists )?public\\.${name} \\((.*?)\\);`).exec(sql);
  if (!match) throw new Error(`create table public.${name} not found`);
  return match[1];
}

/** The column names of a table body (commas inside parentheses are kept). */
function columnNames(body: string): string[] {
  return body.split(/,(?![^(]*\))/).map((definition) => definition.trim().split(' ')[0]);
}

/** The quoted values of an `in ( ... )` list. */
function quotedList(list: string): string[] {
  return list.split(',').map((value) => value.trim().replace(/'/g, ''));
}

describe('billing migration', () => {
  it('creates subscriptions with plan and status checks, and stripe_events keyed by event id', () => {
    const sql = loadNormalisedSql();
    const subscriptions = tableBody(sql, 'subscriptions');
    expect(columnNames(subscriptions)).toEqual([
      'account_id',
      'plan_id',
      'status',
      'current_period_end',
      'cancel_at_period_end',
      'stripe_customer_id',
      'stripe_subscription_id',
      'updated_at',
    ]);
    expect(subscriptions).toMatch(/plan_id text not null check \(plan_id in \('monthly', 'yearly'\)\)/);
    const status = /status text not null check \(status in \(([^)]+)\)\)/.exec(subscriptions);
    expect(quotedList(status?.[1] ?? '')).toEqual(STRIPE_STATUSES);
    expect(subscriptions).toMatch(/current_period_end timestamptz/);
    expect(subscriptions).toMatch(/cancel_at_period_end boolean not null default false/);
    expect(subscriptions).toMatch(/updated_at timestamptz not null default now\(\)/);

    const events = tableBody(sql, 'stripe_events');
    expect(columnNames(events)).toEqual(['event_id', 'type', 'received_at']);
    expect(events).toMatch(/event_id text primary key/);
    expect(events).toMatch(/received_at timestamptz not null default now\(\)/);
  });

  it('keys subscriptions by the account, deleted with it', () => {
    const subscriptions = tableBody(loadNormalisedSql(), 'subscriptions');
    expect(subscriptions).toMatch(/account_id uuid primary key references auth\.users ?\(id\) on delete cascade/);
  });

  it('keeps each Stripe customer and subscription id on one row only', () => {
    const subscriptions = tableBody(loadNormalisedSql(), 'subscriptions');
    expect(subscriptions).toMatch(/stripe_customer_id text unique/);
    expect(subscriptions).toMatch(/stripe_subscription_id text unique/);
  });

  it('turns on row-level security and grants nothing to anon or authenticated', () => {
    const sql = loadNormalisedSql();
    for (const table of ['subscriptions', 'stripe_events']) {
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
      expect(sql).toContain(`revoke all on table public.${table} from anon, authenticated;`);
    }
    expect(sql).not.toMatch(/grant [^;]* to [^;]*\b(anon|authenticated|public)\b/);
    expect(sql).not.toMatch(/create policy/);
  });

  it('defines no function: billing never looks accounts up by email (Step 18a)', () => {
    const sql = loadNormalisedSql();
    expect(sql).not.toMatch(/create (or replace )?function/);
    expect(sql).not.toContain('account_id_by_email');
    expect(sql).not.toContain('security definer');
  });

  it('stores no email, card or amount column (AC8.10.2 boundary)', () => {
    const sql = loadNormalisedSql();
    const forbidden = /\b(email|card\w*|\w*_last4|pan|cvc|amount\w*|price\w*|address\w*)\b/;
    for (const table of ['subscriptions', 'stripe_events']) {
      for (const column of columnNames(tableBody(sql, table))) expect(column).not.toMatch(forbidden);
    }
  });

  it('extends the signal_events kind check with the billing kinds, in SIGNAL_KINDS order', () => {
    // Later migrations (U7) replace the check with a longer list; their own
    // test checks the full list against SIGNAL_KINDS.
    const sql = loadNormalisedSql();
    expect(sql).toContain('alter table public.signal_events drop constraint if exists signal_events_kind_check;');
    const match = /alter table public\.signal_events add constraint signal_events_kind_check check \(kind in \(([^)]+)\)\);/.exec(sql);
    expect(match).not.toBeNull();
    const sqlKinds = quotedList(match?.[1] ?? '');
    expect(SIGNAL_KINDS.slice(0, sqlKinds.length)).toEqual(sqlKinds);
    for (const kind of ['checkout', 'payment', 'subscription_status']) expect(SIGNAL_KINDS).toContain(kind);
  });
});
