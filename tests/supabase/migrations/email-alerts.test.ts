/**
 * @module tests/supabase/migrations/email-alerts
 * @description Contract test for the email and alerts migration (unit U7):
 * the four tables `saved_searches`, `alert_digests`, `email_deliveries` and
 * `briefing_issues`, their checks and unique keys (one digest per search and
 * day, one delivery per issue and account), the cascades from `auth.users`,
 * row-level security with nothing granted to the public roles, no email
 * address or body column in `email_deliveries` (AC8.10.2 boundary), and the
 * extended `signal_events` kind check matching `SIGNAL_KINDS` (NFR9 parity).
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { SIGNAL_KINDS } from '../../../supabase/functions/_shared/ops/signals.js';

const MIGRATION_PATH = resolve(process.cwd(), 'supabase/migrations/20261206000001_email_alerts.sql');
const TABLES = ['saved_searches', 'alert_digests', 'email_deliveries', 'briefing_issues'];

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

/** The column names of a table body; table constraints (`unique (...)`) are skipped. */
function columnNames(body: string): string[] {
  return body
    .split(/,(?![^(]*\))/)
    .map((definition) => definition.trim().split(' ')[0])
    .filter((name) => !['unique', 'primary', 'constraint', 'check', 'foreign'].includes(name));
}

/** The quoted values of an `in ( ... )` list. */
function quotedList(list: string): string[] {
  return list.split(',').map((value) => value.trim().replace(/'/g, ''));
}

describe('email and alerts migration', () => {
  it('creates the four tables with their columns and checks', () => {
    const sql = loadNormalisedSql();
    const searches = tableBody(sql, 'saved_searches');
    expect(columnNames(searches)).toEqual([
      'id',
      'account_id',
      'query',
      'language',
      'created_at',
      'last_matched_at',
      'last_digest_on',
      'new_item_ids',
    ]);
    expect(searches).toMatch(/query text not null check \(char_length\(query\) between 2 and 200\)/);
    expect(searches).toMatch(/language text not null check \(language in \('en', 'sv'\)\)/);

    const digests = tableBody(sql, 'alert_digests');
    expect(columnNames(digests)).toEqual(['id', 'saved_search_id', 'account_id', 'digest_on', 'item_ids', 'status', 'created_at']);
    const digestStatus = /status text not null default 'pending' check \(status in \(([^)]+)\)\)/.exec(digests);
    expect(quotedList(digestStatus?.[1] ?? '')).toEqual(['pending', 'sent', 'failed']);

    const deliveries = tableBody(sql, 'email_deliveries');
    expect(columnNames(deliveries)).toEqual([
      'id',
      'kind',
      'template',
      'account_id',
      'issue_id',
      'status',
      'error_code',
      'error_reason',
      'attempted_at',
    ]);
    expect(deliveries).toMatch(/kind text not null check \(kind in \('alert', 'briefing'\)\)/);
    // `pending` marks a recipient recorded at the first run and not yet sent (AC8.5.2).
    expect(deliveries).toMatch(/status text not null check \(status in \('pending', 'sent', 'failed'\)\)/);

    const issues = tableBody(sql, 'briefing_issues');
    expect(columnNames(issues)).toEqual(['id', 'week', 'title_en', 'title_sv', 'body_en', 'body_sv', 'published_at', 'recipients_recorded_at']);
    expect(issues).toMatch(/recipients_recorded_at timestamptz(?! not null)/);
    expect(issues).toMatch(/week text not null unique check \(week ~ '\^\[0-9\]\{4\}-w\(0\[1-9\]\|\[1-4\]\[0-9\]\|5\[0-3\]\)\$'\)/);
  });

  it('keeps one digest per search and day, one delivery per issue and account, and one search per query', () => {
    const sql = loadNormalisedSql();
    expect(tableBody(sql, 'alert_digests')).toContain('unique (saved_search_id, digest_on)');
    expect(tableBody(sql, 'email_deliveries')).toContain('unique (issue_id, account_id)');
    expect(tableBody(sql, 'saved_searches')).toContain('unique (account_id, query)');
  });

  it('deletes everything an account owns when the account is deleted', () => {
    const sql = loadNormalisedSql();
    for (const table of ['saved_searches', 'alert_digests', 'email_deliveries']) {
      expect(tableBody(sql, table)).toMatch(/account_id uuid not null references auth\.users ?\(id\) on delete cascade/);
    }
    expect(tableBody(sql, 'alert_digests')).toMatch(/saved_search_id uuid not null references public\.saved_searches ?\(id\) on delete cascade/);
    expect(tableBody(sql, 'email_deliveries')).toMatch(/issue_id uuid references public\.briefing_issues ?\(id\) on delete cascade/);
  });

  it('turns on row-level security and grants nothing to anon or authenticated', () => {
    const sql = loadNormalisedSql();
    for (const table of TABLES) {
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
      expect(sql).toContain(`revoke all on table public.${table} from anon, authenticated;`);
    }
    expect(sql).not.toMatch(/grant [^;]* to [^;]*\b(anon|authenticated|public)\b/);
    expect(sql).not.toMatch(/create policy/);
    expect(sql).not.toMatch(/create (or replace )?function/);
  });

  it('stores no email address or email body in email_deliveries or saved_searches (AC8.10.2 boundary)', () => {
    const sql = loadNormalisedSql();
    const forbidden = /\b(\w*email\w*|\w*address\w*|recipient\w*|to_\w*|html\w*|text_?body|body\w*|subject\w*)\b/;
    for (const table of ['email_deliveries', 'saved_searches', 'alert_digests']) {
      for (const column of columnNames(tableBody(sql, table))) expect(column).not.toMatch(forbidden);
    }
  });

  it('extends the signal_events kind check to exactly SIGNAL_KINDS, adding email and alert', () => {
    const sql = loadNormalisedSql();
    expect(sql).toContain('alter table public.signal_events drop constraint if exists signal_events_kind_check;');
    const match = /alter table public\.signal_events add constraint signal_events_kind_check check \(kind in \(([^)]+)\)\);/.exec(sql);
    expect(match).not.toBeNull();
    expect(quotedList(match?.[1] ?? '')).toEqual([...SIGNAL_KINDS]);
    for (const kind of ['email', 'alert']) expect(SIGNAL_KINDS).toContain(kind);
  });
});
