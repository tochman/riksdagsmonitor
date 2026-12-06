/**
 * @module supabase/functions/_shared/briefings/store
 * @description Data access for weekly briefings and email deliveries
 * (unit U7), on the PostgREST client from `alerts/store.ts`.
 *
 * - {@link createBriefingStore}: inserts a `briefing_issues` row, which U8's
 *   members' area lists (AC8.5.1); a re-run of the same week finds the
 *   existing issue and keeps its publication time. Lists the subscribers
 *   active at a given time with U6's `isActive` (AC8.5.2). The first run
 *   records those recipients as `pending` deliveries and marks the issue
 *   (`recipients_recorded_at`); a re-run lists the issue's deliveries and
 *   retries only the failed or pending ones, so nobody who subscribed after
 *   publication gets it.
 * - {@link createDeliveryLog}: the Notifier's `DeliveryLog`: a briefing
 *   delivery is upserted per issue and account, an alert delivery inserted.
 *   Never an email address or body (AC8.10.2 boundary).
 *
 * Every database error becomes `unavailable` with the database's message.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { StoreResult } from '../billing/store.ts';
import { isActive } from '../billing/status.ts';
import {
  UNIQUE_VIOLATION,
  asDate,
  asString,
  filter,
  selectAll,
  toSubscriptionState,
  unavailable,
  type RestClient,
  type Row,
} from '../alerts/store.ts';
import type { DeliveryEntry, DeliveryLog } from '../notify/notifier.ts';

/** A briefing's content, as parsed from the maintainer's markdown file. */
export interface BriefingDraft {
  /** ISO week, `YYYY-Www`. */
  week: string;
  titleEn: string;
  titleSv: string;
  bodyEn: string;
  bodySv: string;
}

export interface BriefingIssue extends BriefingDraft {
  id: string;
  publishedAt: Date;
  /** When the first run recorded its recipients; `null` until then. */
  recipientsRecordedAt: Date | null;
}

export interface DeliveryState {
  accountId: string;
  /** `pending`: recorded as a recipient, not yet sent. */
  status: 'pending' | 'sent' | 'failed';
}

export interface BriefingStore {
  /** Inserts the issue published at `now`; `created: false` when the week already has one. */
  publishIssue(draft: BriefingDraft, now: Date): Promise<StoreResult<{ issue: BriefingIssue; created: boolean }>>;
  /** Account ids whose subscription is active at `at` (AC8.5.2). */
  listActiveSubscribers(at: Date): Promise<StoreResult<string[]>>;
  /**
   * Writes a `pending` delivery for each recipient (rows that already exist
   * are kept), then sets the issue's `recipients_recorded_at` to `at`.
   */
  recordRecipients(issueId: string, accountIds: string[], at: Date): Promise<StoreResult<null>>;
  listDeliveries(issueId: string): Promise<StoreResult<DeliveryState[]>>;
}

const ISSUE_COLUMNS = 'id, week, title_en, title_sv, body_en, body_sv, published_at, recipients_recorded_at';

const DELIVERY_STATUSES: readonly DeliveryState['status'][] = ['pending', 'sent', 'failed'];

function isDeliveryStatus(value: unknown): value is DeliveryState['status'] {
  return typeof value === 'string' && (DELIVERY_STATUSES as readonly string[]).includes(value);
}

/** The statuses `isActive` can accept; narrows the query before the exact check. */
const ACTIVE_STATUSES = ['active', 'trialing', 'past_due'];

function toIssue(row: Row): BriefingIssue | null {
  const id = asString(row.id);
  const week = asString(row.week);
  const titleEn = asString(row.title_en);
  const titleSv = asString(row.title_sv);
  const bodyEn = asString(row.body_en);
  const bodySv = asString(row.body_sv);
  const publishedAt = asDate(row.published_at);
  if (!id || !week || !titleEn || !titleSv || !bodyEn || !bodySv || !publishedAt) return null;
  return { id, week, titleEn, titleSv, bodyEn, bodySv, publishedAt, recipientsRecordedAt: asDate(row.recipients_recorded_at) };
}

export function createBriefingStore(rest: RestClient): BriefingStore {
  const findByWeek = async (week: string): Promise<StoreResult<BriefingIssue>> => {
    const found = await rest.select('briefing_issues', { select: ISSUE_COLUMNS, filters: { week: filter.eq(week) }, limit: 1 });
    if (!found.ok) return unavailable(found.error.message);
    const issue = found.value[0] ? toIssue(found.value[0]) : null;
    return issue ? { ok: true, value: issue } : unavailable(`no readable briefing_issues row for ${week}`);
  };

  return {
    async publishIssue(draft, now) {
      const inserted = await rest.insert('briefing_issues', {
        week: draft.week,
        title_en: draft.titleEn,
        title_sv: draft.titleSv,
        body_en: draft.bodyEn,
        body_sv: draft.bodySv,
        published_at: now.toISOString(),
      });
      if (!inserted.ok) {
        if (inserted.error.code !== UNIQUE_VIOLATION) return unavailable(inserted.error.message);
        const existing = await findByWeek(draft.week);
        return existing.ok ? { ok: true, value: { issue: existing.value, created: false } } : existing;
      }
      const issue = inserted.value[0] ? toIssue(inserted.value[0]) : null;
      return issue ? { ok: true, value: { issue, created: true } } : unavailable('insert returned no readable issue');
    },

    async listActiveSubscribers(at) {
      const rows = await selectAll(rest, 'subscriptions', {
        select: 'account_id, status, current_period_end',
        filters: { status: filter.in(ACTIVE_STATUSES), current_period_end: filter.gt(at.toISOString()) },
        order: 'account_id.asc',
      });
      if (!rows.ok) return unavailable(rows.error.message);
      const accountIds: string[] = [];
      for (const row of rows.value) {
        const accountId = asString(row.account_id);
        if (accountId && isActive(toSubscriptionState(row), at)) accountIds.push(accountId);
      }
      return { ok: true, value: accountIds };
    },

    async recordRecipients(issueId, accountIds, at) {
      if (accountIds.length > 0) {
        const rows = accountIds.map((accountId) => toDeliveryRow({
          kind: 'briefing',
          template: 'briefing',
          accountId,
          issueId,
          status: 'pending',
          errorCode: null,
          errorReason: null,
          attemptedAt: at,
        }));
        // One statement: either every row is written or none. A unique
        // violation means an earlier run wrote them before it stopped.
        const inserted = await rest.insert('email_deliveries', rows);
        if (!inserted.ok && inserted.error.code !== UNIQUE_VIOLATION) return unavailable(inserted.error.message);
      }
      const marked = await rest.update('briefing_issues', { id: filter.eq(issueId) }, { recipients_recorded_at: at.toISOString() });
      return marked.ok ? { ok: true, value: null } : unavailable(marked.error.message);
    },

    async listDeliveries(issueId) {
      const rows = await selectAll(rest, 'email_deliveries', {
        select: 'account_id, status',
        filters: { issue_id: filter.eq(issueId) },
        order: 'account_id.asc',
      });
      if (!rows.ok) return unavailable(rows.error.message);
      const deliveries: DeliveryState[] = [];
      for (const row of rows.value) {
        const accountId = asString(row.account_id);
        if (accountId && isDeliveryStatus(row.status)) deliveries.push({ accountId, status: row.status });
      }
      return { ok: true, value: deliveries };
    },
  };
}

/** A delivery row: an attempt the Notifier logged, or a recipient recorded as `pending`. */
function toDeliveryRow(entry: Omit<DeliveryEntry, 'status'> & { status: DeliveryState['status'] }): Row {
  return {
    kind: entry.kind,
    template: entry.template,
    account_id: entry.accountId,
    issue_id: entry.issueId,
    status: entry.status,
    error_code: entry.errorCode,
    error_reason: entry.errorReason,
    attempted_at: entry.attemptedAt.toISOString(),
  };
}

export function createDeliveryLog(rest: RestClient): DeliveryLog {
  return {
    async record(entry) {
      const row = toDeliveryRow(entry);
      const written = entry.issueId
        ? await rest.insert('email_deliveries', row, { onConflict: 'issue_id,account_id', merge: true })
        : await rest.insert('email_deliveries', row);
      return written.ok ? { ok: true, value: null } : unavailable(written.error.message);
    },
  };
}
