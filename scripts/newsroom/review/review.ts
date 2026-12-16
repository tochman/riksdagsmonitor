/**
 * @module scripts/newsroom/review/review
 * @description Has a finished article reviewed by two reviewers that did not
 * write it (US-0209: FR1.1, FR4.5, FR6.1 to FR6.3, FR7.2). They report and
 * change nothing. Every end of a call is an outcome, and a review without a
 * usable report is missing; only a file error or a fault in the code throws.
 */

import { reviewFile, writeFile, type FileOps } from '../analyse/files.js';
import type { Handoff } from '../analyse/handoff.js';
import { outcomeText } from '../analyse/outcome.js';
import type { PlannedArticle } from '../analyse/plan.js';
import type { ClaudeGateway, ClaudeRequest } from '../claude/gateway.js';
import type { CallKind } from '../shared/types.js';
import { MAX_REVIEW_DETAIL_CHARS, NONE_LEFT_OUT, type ReviewOutcome, type Reviewer } from './outcome.js';
import { callFailure, readReview, reportedOutcome, type ReadResult, type ReviewReport } from './report.js';
import { buildColdReviewRequest, buildSourceReviewRequest, reviewedText } from './request.js';

/** What the reviews need. */
export interface ReviewDeps {
  gateway: Pick<ClaudeGateway, 'callClaude'>;
  runDir: string;
  guides: ReadonlyMap<Reviewer, string>;
  ops?: FileOps;
}

/** A finished article and what it was made from. */
export interface ReviewInput {
  article: PlannedArticle;
  handoffs: readonly Handoff[];
  title: string;
  /** The assembled English article. */
  markdown: string;
}

/** Reviews one article: both reviewers at once, and both are waited for also when one throws. */
export async function reviewArticle({ article, handoffs, title, markdown }: ReviewInput, { gateway, runDir, guides, ops }: ReviewDeps): Promise<ReviewOutcome[]> {
  const { articleId, documentType } = article;
  const text = reviewedText({ title, markdown });
  const guideOf = (reviewer: Reviewer): string => guides.get(reviewer) ?? '';

  const ask = async (reviewer: Reviewer, kind: CallKind, request: ClaudeRequest): Promise<{ reviewer: Reviewer; read: ReadResult<ReviewReport> }> => {
    const result = await gateway.callClaude(kind, reviewer, articleId, request);
    if (!result.ok) return { reviewer, read: { ok: false, detail: callFailure(result.outcome) } };
    const read = readReview(result.text, reviewer, text);
    return { reviewer, read: read.ok ? read : { ok: false, detail: `its answer cannot be used: ${read.detail}` } };
  };
  const settled = await Promise.allSettled([
    ask('cold-reader', 'cold-review', buildColdReviewRequest(guideOf('cold-reader'), text)),
    ask('source-reviewer', 'source-review', buildSourceReviewRequest(guideOf('source-reviewer'), text, article, handoffs)),
  ]);

  return settled.map((result) => {
    if (result.status === 'rejected') throw result.reason;
    const { reviewer, read } = result.value;
    const outcome: ReviewOutcome = read.ok
      ? reportedOutcome(reviewer, read.report)
      : { reviewer, status: 'missing', detail: outcomeText(read.detail, MAX_REVIEW_DETAIL_CHARS), findings: [], leftOut: { ...NONE_LEFT_OUT } };
    // The file has every finding, also those that the run log has no room for.
    const kept = { schemaVersion: 1, articleId, reviewer, status: outcome.status, ...(read.ok ? read.report : { detail: outcome.detail }) };
    writeFile(reviewFile(runDir, documentType, reviewer), `${JSON.stringify(kept, null, 2)}\n`, ops);
    return outcome;
  });
}
