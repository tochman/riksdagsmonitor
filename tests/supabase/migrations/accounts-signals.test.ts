/**
 * @module tests/supabase/migrations/accounts-signals
 * @description Contract test for the `signal_events` migration (OpsSignals):
 * table shape, check constraints, row-level security with no grants for the
 * public roles, and no personal data columns (NFR9, AC8.10.2 boundary).
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

const MIGRATION_PATH = resolve(
  process.cwd(),
  'supabase/migrations/20261204000001_accounts_signals.sql',
);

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

/** Returns the body of `create table ... public.signal_events ( ... );`. */
function tableBody(sql: string): string {
  const match = /create table (?:if not exists )?public\.signal_events \((.*?)\);/.exec(sql);
  if (!match) throw new Error('create table public.signal_events not found');
  return match[1];
}

describe('signal_events migration', () => {
  it('creates signal_events with event_id uuid primary key and at timestamptz', () => {
    const body = tableBody(loadNormalisedSql());
    expect(body).toMatch(/event_id uuid primary key default gen_random_uuid\(\)/);
    expect(body).toMatch(/at timestamptz not null default now\(\)/);
  });

  it('constrains kind and outcome with check constraints', () => {
    const body = tableBody(loadNormalisedSql());
    expect(body).toMatch(/kind text not null check \(kind in \([^)]+\)\)/);
    expect(body).toMatch(
      /outcome text not null check \(outcome in \('success', 'failure', 'error'\)\)/,
    );
  });

  it('enables row-level security on the table', () => {
    expect(loadNormalisedSql()).toContain(
      'alter table public.signal_events enable row level security;',
    );
  });

  it('grants nothing to anon or authenticated and defines no policies', () => {
    const sql = loadNormalisedSql();
    expect(sql).toContain('revoke all on table public.signal_events from anon, authenticated;');
    expect(sql).not.toMatch(/grant [^;]* to [^;]*\b(anon|authenticated|public)\b/);
    expect(sql).not.toMatch(/create policy/);
  });

  it('stores no email, token or other personal data column', () => {
    const body = tableBody(loadNormalisedSql());
    const columns = body
      .split(/,(?![^(]*\))/)
      .map((definition) => definition.trim().split(' ')[0]);
    expect(columns).toEqual(['event_id', 'kind', 'outcome', 'at']);
    expect(body).not.toMatch(/\b(email|\w*token\w*|user_id|account_id|ip_address)\b/);
  });
});
