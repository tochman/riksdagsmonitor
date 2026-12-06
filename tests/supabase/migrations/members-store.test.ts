/**
 * @module tests/supabase/migrations/members-store
 * @description Contract test for the members' store migration (unit U8,
 * AC8.4.1): the Storage bucket `members` is created private
 * (`public = false`), its one policy is for the service role only, and
 * nothing in the migration grants or opens it to `anon`, `authenticated`
 * or `public`. Members' files are therefore never reachable by their
 * address; only the `members-file` Edge Function reads them, after the
 * access check.
 */

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const MIGRATION_PATH = resolve(process.cwd(), 'supabase/migrations/20261206000002_members_store.sql');

/** Reads the migration, drops `--` comments and collapses whitespace. */
function loadNormalisedSql(): string {
  if (!existsSync(MIGRATION_PATH)) throw new Error(`migration not found: ${MIGRATION_PATH}`);
  return readFileSync(MIGRATION_PATH, 'utf8')
    .split('\n')
    .map((line) => line.replace(/--.*$/, ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

/** Every `create policy ... ;` statement. */
function policies(sql: string): string[] {
  return sql.match(/create policy [^;]+;/g) ?? [];
}

describe('members store migration', () => {
  it('creates the members bucket as private, and keeps it private on a re-run', () => {
    const sql = loadNormalisedSql();
    const insert = /insert into storage\.buckets \(([^)]+)\) values \(([^)]+)\)(.*?);/.exec(sql);
    expect(insert, 'insert into storage.buckets').not.toBeNull();
    const columns = (insert?.[1] ?? '').split(',').map((column) => column.trim());
    const values = (insert?.[2] ?? '').split(',').map((value) => value.trim());
    const row = Object.fromEntries(columns.map((column, index) => [column, values[index]]));
    expect(row.id).toBe("'members'");
    expect(row.public).toBe('false');
    expect(insert?.[3]).toMatch(/on conflict \(id\) do update set public = false/);
  });

  it('has one policy on storage.objects, for the service role only and the members bucket only', () => {
    const sql = loadNormalisedSql();
    const found = policies(sql);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/on storage\.objects/);
    expect(found[0]).toMatch(/ to service_role /);
    expect(found[0]).toMatch(/using \(bucket_id = 'members'\)/);
    expect(found[0]).toMatch(/with check \(bucket_id = 'members'\)/);
  });

  it('grants nothing to anon, authenticated or public', () => {
    const sql = loadNormalisedSql();
    expect(sql).not.toMatch(/\bgrant\b/);
    expect(sql).not.toMatch(/\bto (anon|authenticated|public)\b/);
    for (const policy of policies(sql)) expect(policy).not.toMatch(/\b(anon|authenticated|public)\b/);
  });

  it('never makes the bucket public', () => {
    const sql = loadNormalisedSql();
    expect(sql).not.toMatch(/public\s*=\s*true/);
    expect(sql).not.toMatch(/'members',\s*'members',\s*true/);
  });
});
