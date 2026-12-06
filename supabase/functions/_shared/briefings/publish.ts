/**
 * @module supabase/functions/_shared/briefings/publish
 * @description BriefingPublisher (unit U7, US8.5): publishes one weekly
 * briefing and emails it.
 *
 * 1. The maintainer's file is parsed and checked first (`parse.ts`); a bad
 *    file fails with the field named before anything is written.
 * 2. A `briefing_issues` row is inserted, published now; U8's members' area
 *    lists it (AC8.5.1). A re-run of the same week finds that issue and
 *    keeps its publication time.
 * 3. The first run records the subscribers active at the publication time
 *    as `pending` deliveries before any send (AC8.5.2). Only those
 *    recipients are emailed, in English with a link to the Swedish
 *    version. A re-run sends only to recorded recipients whose delivery is
 *    `failed` or still `pending`, so it never reaches someone who
 *    subscribed after publication. Each send carries an idempotency key
 *    per issue and account. When an earlier run stopped between creating
 *    the issue and recording its recipients, the re-run records them then
 *    and logs `briefing_recipients_recorded_late`.
 * 4. Each failure is logged with the account id and the reason by the
 *    Notifier (AC8.5.3), and the run carries on.
 *
 * The summary (recipients, sent, failed, skipped) comes with the exit
 * status: 0 when every delivery succeeded, 2 when some failed, 1 when
 * nothing could be published.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { Logger } from '../http.ts';
import { notify, type NotifierDeps } from '../notify/notifier.ts';
import { renderBriefing } from '../notify/templates/briefing.ts';
import { parseBriefing } from './parse.ts';
import type { BriefingStore } from './store.ts';

/** Pause between sends, under Resend's default rate limit of 2 requests a second. */
export const SEND_PAUSE_MS = 600;

export interface PublishDeps {
  store: BriefingStore;
  notifier: NotifierDeps;
  logger: Logger;
  now: () => Date;
  config: { siteOrigin: string };
  pauseMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export interface PublishSummary {
  week: string;
  issueId: string;
  /** `false` on a re-run of a week already published. */
  created: boolean;
  recipients: number;
  sent: number;
  failed: number;
  skipped: number;
}

export type PublishOutcome =
  | { ok: true; exitCode: 0 | 2; summary: PublishSummary }
  | { ok: false; exitCode: 1; message: string; field?: string };

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function publishBriefing(input: { markdown: string; week: string }, deps: PublishDeps): Promise<PublishOutcome> {
  const parsed = parseBriefing(input.markdown, input.week);
  if (!parsed.ok) return { ok: false, exitCode: 1, field: parsed.field, message: `invalid briefing file: ${parsed.message}` };

  const published = await deps.store.publishIssue(parsed.value, deps.now());
  if (!published.ok) return { ok: false, exitCode: 1, message: `briefing store unavailable: ${published.detail}` };
  const { issue, created } = published.value;
  if (!created) deps.logger.info('briefing_issue_exists', { week: issue.week, issueId: issue.id });

  if (!issue.recipientsRecordedAt) {
    if (!created) deps.logger.error('briefing_recipients_recorded_late', { week: issue.week, issueId: issue.id });
    const subscribers = await deps.store.listActiveSubscribers(issue.publishedAt);
    if (!subscribers.ok) return { ok: false, exitCode: 1, message: `subscribers unavailable: ${subscribers.detail}` };
    const recorded = await deps.store.recordRecipients(issue.id, subscribers.value, deps.now());
    if (!recorded.ok) return { ok: false, exitCode: 1, message: `recipients could not be recorded: ${recorded.detail}` };
  }

  // The recorded recipients are the only ones ever emailed for this issue.
  const deliveries = await deps.store.listDeliveries(issue.id);
  if (!deliveries.ok) return { ok: false, exitCode: 1, message: `deliveries unavailable: ${deliveries.detail}` };

  const content = renderBriefing({ week: issue.week, titleEn: issue.titleEn, bodyEn: issue.bodyEn, siteOrigin: deps.config.siteOrigin });
  const sleep = deps.sleep ?? defaultSleep;
  const summary: PublishSummary = { week: issue.week, issueId: issue.id, created, recipients: deliveries.value.length, sent: 0, failed: 0, skipped: 0 };

  for (const { accountId, status } of deliveries.value) {
    if (status === 'sent') {
      summary.skipped += 1;
      continue;
    }
    if (summary.sent + summary.failed > 0) await sleep(deps.pauseMs ?? SEND_PAUSE_MS);
    const result = await notify(
      { kind: 'briefing', template: 'briefing', accountId, issueId: issue.id, content, idempotencyKey: `briefing/${issue.id}/${accountId}` },
      deps.notifier,
    );
    if (result.status === 'sent') summary.sent += 1;
    else summary.failed += 1;
  }
  return { ok: true, exitCode: summary.failed > 0 ? 2 : 0, summary };
}
