/**
 * @module supabase/functions/_shared/members/storage
 * @description Data access for the members' area (unit U8).
 *
 * - {@link createMembersStorage}: the private `members` Supabase Storage
 *   bucket over its REST API (`/storage/v1/object/...`) with plain `fetch`
 *   and the service-role key, so the nightly job needs no SDK and the Edge
 *   Function shares the code. A download returns the whole file (the files
 *   are small JSON documents); an upload sends the complete file in one
 *   request with `x-upsert: true`, so the stored file is replaced only by a
 *   finished one and a failed run leaves yesterday's file in place. Each
 *   request has a 15-second timeout.
 * - {@link createBriefingReader}: reads U7's `briefing_issues` for the
 *   members' briefings page (AC8.5.1), newest first, on U7's PostgREST
 *   client.
 *
 * A missing file is `not_found`; every other Storage or database failure,
 * thrown error and unreadable reply is `unavailable`, with a detail for the
 * logs that never holds personal data.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { StoreResult } from '../billing/store.ts';
import { asDate, asString, filter, unavailable, type RestClient, type Row } from '../alerts/store.ts';

/** The private bucket the members' files live in (migration `20261206000002_members_store.sql`). */
export const MEMBERS_BUCKET = 'members';

/** Per-account files (none today) live under this prefix, which account deletion removes. */
export const ACCOUNT_PREFIX = 'accounts/';

const STORAGE_TIMEOUT_MS = 15_000;

export type StorageResult<T> = { ok: true; value: T } | { ok: false; reason: 'not_found' | 'unavailable'; detail: string };

export interface MembersFile {
  body: string;
  contentType: string;
}

export interface MembersStorage {
  download(path: string): Promise<StorageResult<MembersFile>>;
  /** Stores the complete file at `path`, replacing the old one only when the upload succeeds. */
  upload(path: string, body: string): Promise<StorageResult<null>>;
  /** Removes every file under `accounts/<accountId>/`; returns how many were removed. */
  removeAccountFiles(accountId: string): Promise<StorageResult<number>>;
}

/** The parts of `fetch` the adapter uses; Web `fetch` satisfies it. */
export type StorageFetch = (
  url: string,
  init: { method: 'GET' | 'POST' | 'DELETE'; headers: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

export interface StorageConfig {
  /** The project URL (`SUPABASE_URL`). */
  url: string;
  serviceRoleKey: string;
  fetch: StorageFetch;
  bucket?: string;
  timeoutMs?: number;
}

type Reply = { ok: true; status: number; text: string } | { ok: false; status: number; text: string; detail: string };

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Storage answers a missing object with 404, or with 400 and `statusCode: "404"` in the body. */
function isMissing(reply: Reply): boolean {
  if (reply.status === 404) return true;
  const body = parseJson(reply.text) as { statusCode?: unknown; error?: unknown } | null;
  return reply.status === 400 && (body?.statusCode === '404' || body?.error === 'not_found');
}

function encodePath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}

export function createMembersStorage(config: StorageConfig): MembersStorage {
  const bucket = config.bucket ?? MEMBERS_BUCKET;
  const base = `${config.url.replace(/\/+$/, '')}/storage/v1/object`;
  const timeoutMs = config.timeoutMs ?? STORAGE_TIMEOUT_MS;

  const send = async (method: 'GET' | 'POST' | 'DELETE', url: string, extra: { headers?: Record<string, string>; body?: string } = {}): Promise<Reply> => {
    const headers = { apikey: config.serviceRoleKey, Authorization: `Bearer ${config.serviceRoleKey}`, ...extra.headers };
    try {
      const response = await config.fetch(url, { method, headers, body: extra.body, signal: AbortSignal.timeout(timeoutMs) });
      const text = await response.text();
      return response.ok ? { ok: true, status: response.status, text } : { ok: false, status: response.status, text, detail: `HTTP ${response.status}` };
    } catch (error) {
      return { ok: false, status: 0, text: '', detail: error instanceof Error ? error.message : String(error) };
    }
  };

  const failed = <T>(reply: Reply & { ok: false }): StorageResult<T> =>
    isMissing(reply) ? { ok: false, reason: 'not_found', detail: reply.detail } : { ok: false, reason: 'unavailable', detail: reply.detail };

  return {
    async download(path) {
      const reply = await send('GET', `${base}/${bucket}/${encodePath(path)}`);
      if (!reply.ok) return failed(reply);
      return { ok: true, value: { body: reply.text, contentType: 'application/json; charset=utf-8' } };
    },

    async upload(path, body) {
      const reply = await send('POST', `${base}/${bucket}/${encodePath(path)}`, {
        headers: { 'Content-Type': 'application/json', 'x-upsert': 'true', 'Cache-Control': 'no-store' },
        body,
      });
      return reply.ok ? { ok: true, value: null } : { ok: false, reason: 'unavailable', detail: reply.detail };
    },

    async removeAccountFiles(accountId) {
      const prefix = `${ACCOUNT_PREFIX}${accountId}/`;
      const listed = await send('POST', `${base}/list/${bucket}`, {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix, limit: 1000, offset: 0 }),
      });
      if (!listed.ok) return { ok: false, reason: 'unavailable', detail: listed.detail };
      const entries = parseJson(listed.text);
      if (!Array.isArray(entries)) return { ok: false, reason: 'unavailable', detail: 'unreadable file list' };
      const names = entries.map((entry) => asString((entry as { name?: unknown } | null)?.name)).filter((name): name is string => name !== null);
      if (names.length === 0) return { ok: true, value: 0 };
      const removed = await send('DELETE', `${base}/${bucket}`, {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefixes: names.map((name) => `${prefix}${name}`) }),
      });
      return removed.ok ? { ok: true, value: names.length } : { ok: false, reason: 'unavailable', detail: removed.detail };
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  Briefing issues (read only)                                               */
/* -------------------------------------------------------------------------- */

export interface BriefingSummary {
  id: string;
  /** ISO week, `YYYY-Www`. */
  week: string;
  titleEn: string;
  titleSv: string;
  /** ISO timestamp. */
  publishedAt: string;
}

export interface BriefingDetail extends BriefingSummary {
  bodyEn: string;
  bodySv: string;
}

export interface BriefingReader {
  /** Every issue, newest first. */
  list(): Promise<StoreResult<BriefingSummary[]>>;
  /** One issue, or `null` when there is none with that id. */
  get(id: string): Promise<StoreResult<BriefingDetail | null>>;
}

const SUMMARY_COLUMNS = 'id, week, title_en, title_sv, published_at';
const DETAIL_COLUMNS = `${SUMMARY_COLUMNS}, body_en, body_sv`;

/** At most this many issues are listed (two years of weekly issues). */
export const MAX_LISTED_ISSUES = 104;

function toSummary(row: Row): BriefingSummary | null {
  const id = asString(row.id);
  const week = asString(row.week);
  const titleEn = asString(row.title_en);
  const titleSv = asString(row.title_sv);
  const publishedAt = asDate(row.published_at);
  if (!id || !week || !titleEn || !titleSv || !publishedAt) return null;
  return { id, week, titleEn, titleSv, publishedAt: publishedAt.toISOString() };
}

function toDetail(row: Row): BriefingDetail | null {
  const summary = toSummary(row);
  const bodyEn = asString(row.body_en);
  const bodySv = asString(row.body_sv);
  return summary && bodyEn && bodySv ? { ...summary, bodyEn, bodySv } : null;
}

export function createBriefingReader(rest: RestClient): BriefingReader {
  return {
    async list() {
      const rows = await rest.select('briefing_issues', { select: SUMMARY_COLUMNS, order: 'published_at.desc', limit: MAX_LISTED_ISSUES });
      if (!rows.ok) return unavailable(rows.error.message);
      const issues: BriefingSummary[] = [];
      for (const row of rows.value) {
        const issue = toSummary(row);
        if (!issue) return unavailable('unreadable briefing_issues row');
        issues.push(issue);
      }
      return { ok: true, value: issues };
    },

    async get(id) {
      const rows = await rest.select('briefing_issues', { select: DETAIL_COLUMNS, filters: { id: filter.eq(id) }, limit: 1 });
      if (!rows.ok) return unavailable(rows.error.message);
      if (!rows.value[0]) return { ok: true, value: null };
      const issue = toDetail(rows.value[0]);
      return issue ? { ok: true, value: issue } : unavailable('unreadable briefing_issues row');
    },
  };
}
