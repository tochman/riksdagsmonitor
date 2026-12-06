/**
 * @module Scripts/SendAlerts/Index
 * @description The nightly saved-search alerts job (unit U7, US8.12),
 * with every external service passed in as a port.
 *
 * 1. Load the saved searches whose owner is active now (AC8.12.4).
 * 2. Plan today's digests from the built search index (`alerts/digest.ts`,
 *    U3's `matchQuery`): one per search with new items (AC8.12.3).
 * 3. For each, claim the day's digest row first, so a re-run the same day
 *    sends nothing; a search deleted in the meantime is skipped.
 * 4. Email the digest in the search's language through the Notifier, which
 *    logs every attempt and failure (AC8.5.3 pattern).
 * 5. Record the result: a sent digest moves `last_matched_at` forward and
 *    keeps the item ids for the members' area (AC8.12.2); a failed one
 *    leaves the window where it was, so tomorrow's alert includes them.
 *    Each digest records an `alert` signal (NFR9).
 *
 * One failure never stops the run. Exit status: 0 all sent, 2 some failed,
 * 1 nothing could be loaded. The daily run at 05:00 UTC, after the 03:30
 * data refresh, alerts within 24 hours of an item reaching the published
 * index [assumption].
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { SearchIndexFile } from '../../src/browser/shared/analytics/search.js';
import { planDigests, type PlannedDigest } from '../../supabase/functions/_shared/alerts/digest.js';
import type { AlertStore } from '../../supabase/functions/_shared/alerts/store.js';
import type { Logger } from '../../supabase/functions/_shared/http.js';
import { notify, type NotifierDeps } from '../../supabase/functions/_shared/notify/notifier.js';
import { renderAlertDigest } from '../../supabase/functions/_shared/notify/templates/alert-digest.js';
import { recordSignal } from '../../supabase/functions/_shared/ops/signals.js';
import { SEND_PAUSE_MS } from '../../supabase/functions/_shared/briefings/publish.js';

export interface SendAlertsDeps {
  store: AlertStore;
  notifier: NotifierDeps;
  index: Pick<SearchIndexFile, 'entries'>;
  now: () => Date;
  logger: Logger;
  siteOrigin: string;
  pauseMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export interface AlertsSummary {
  /** Saved searches of active owners. */
  candidates: number;
  /** Searches with new items today. */
  digests: number;
  sent: number;
  failed: number;
  /** Digests already sent today, or searches deleted during the run. */
  skipped: number;
}

export type AlertsOutcome = { ok: true; exitCode: 0 | 2; summary: AlertsSummary } | { ok: false; exitCode: 1; message: string };

type DigestResult = 'sent' | 'failed' | 'skipped';

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function deliverDigest(digest: PlannedDigest, deps: SendAlertsDeps, now: Date): Promise<DigestResult> {
  const { search } = digest;
  const claim = await deps.store.claimDigest({ searchId: search.id, accountId: search.accountId, digestOn: digest.digestOn, itemIds: digest.itemIds });
  if (!claim.ok) {
    deps.logger.error('alert_digest_claim_failed', { searchId: search.id, accountId: search.accountId, detail: claim.detail });
    return 'failed';
  }
  if (claim.value.kind !== 'claimed') return 'skipped';

  const content = renderAlertDigest({ language: search.language, query: search.query, items: digest.items, totalNew: digest.totalNew, siteOrigin: deps.siteOrigin });
  const result = await notify(
    { kind: 'alert', template: 'alert-digest', accountId: search.accountId, issueId: null, content, idempotencyKey: `alert/${claim.value.digestId}` },
    deps.notifier,
  );
  const status = result.status === 'sent' ? 'sent' : 'failed';
  const completed = await deps.store.completeDigest({ digestId: claim.value.digestId, searchId: search.id, status, digestOn: digest.digestOn, itemIds: digest.itemIds, matchedAt: now });
  if (!completed.ok) deps.logger.error('alert_digest_update_failed', { searchId: search.id, accountId: search.accountId, status, detail: completed.detail });
  await recordSignal(deps.notifier.signals, { kind: 'alert', outcome: status === 'sent' ? 'success' : 'failure' }, deps.notifier);
  return status;
}

export async function sendAlerts(deps: SendAlertsDeps): Promise<AlertsOutcome> {
  const now = deps.now();
  const candidates = await deps.store.listCandidates(now);
  if (!candidates.ok) return { ok: false, exitCode: 1, message: `saved searches unavailable: ${candidates.detail}` };
  const digests = planDigests({ candidates: candidates.value, index: deps.index, now });
  const summary: AlertsSummary = { candidates: candidates.value.length, digests: digests.length, sent: 0, failed: 0, skipped: 0 };
  const sleep = deps.sleep ?? defaultSleep;
  for (const digest of digests) {
    if (summary.sent + summary.failed > 0) await sleep(deps.pauseMs ?? SEND_PAUSE_MS);
    summary[await deliverDigest(digest, deps, now)] += 1;
  }
  return { ok: true, exitCode: summary.failed > 0 ? 2 : 0, summary };
}
