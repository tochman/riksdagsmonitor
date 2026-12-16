/**
 * @module scripts/newsroom/analyse/summary
 * @description The analyse job's summary as Markdown (US-0207, U4: NFR8.5).
 * Outcomes hold plain text that may come from a reply, so every such text
 * goes through {@link markdownCell}. The publish job (U5) uses it as well,
 * for the pull request.
 */

import { REVIEWER_NAMES, REVIEW_GRADES, gradeCounts, type ReviewOutcome } from '../review/outcome.js';
import type { RunLogRecord } from '../shared/types.js';
import { readArticleOutcomes, type ArticleOutcome } from './outcome.js';

const EMPTY = '–';

/**
 * Plain text as one table cell. In a code span an `@name` notifies nobody, a
 * link is no link and HTML is text.
 */
export function markdownCell(text: string): string {
  const line = text.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').trim();
  if (line === '') return EMPTY;
  // Backslashes are doubled too: one before a pipe would undo the pipe's own escape.
  return `\`${line.replaceAll('`', '\'').replace(/[\\|]/g, '\\$&')}\``;
}

function row({ articleId, documentType, title, status, reason, specialists, gate, words }: ArticleOutcome, record: RunLogRecord): string {
  const micros = record.callRecords.filter((call) => call.articleId === articleId).reduce((sum, call) => sum + call.costMicros, 0);
  const answered = specialists.filter((item) => item.status === 'answered').length;
  const cells = [
    documentType,
    markdownCell(title ?? ''),
    status,
    reason ?? EMPTY,
    specialists.length === 0 ? EMPTY : `${answered} of ${specialists.length}`,
    gate.length === 0 ? EMPTY : String(gate.at(-1)?.attempt),
    words?.toLocaleString('en-US') ?? EMPTY,
    `$${(micros / 1_000_000).toFixed(2)}`,
  ];
  return `| ${cells.join(' | ')} |`;
}

/** How one review ended, in a few words (US-0209). */
function reviewText(review: ReviewOutcome): string {
  const name = REVIEWER_NAMES[review.reviewer];
  if (review.status === 'missing') return `${name} missing, ${markdownCell(review.detail ?? '')}`;
  const counts = gradeCounts(review);
  return `${name} ${REVIEW_GRADES.map((grade) => `${counts[grade]} ${grade}`).join(', ')}`;
}

/** The job summary from the closed run log, or without one when the log could not be read. */
export function renderAnalyseSummary(record: RunLogRecord | undefined, { failed = false }: { failed?: boolean } = {}): string {
  const outcomes = record === undefined ? [] : readArticleOutcomes(record);
  const lines = ['## Newsroom: analyse', ''];
  if (failed) lines.push('The job ended with an error. The run log has its type.', '');
  if (record !== undefined && outcomes.length > 0) {
    lines.push(
      '| Type | Title | Status | Reason | Specialists | Attempts | Words | Cost |',
      '|---|---|---|---|---|---|---|---|',
      ...outcomes.map((outcome) => row(outcome, record)),
      '',
      ...outcomes.flatMap(({ documentType, reviews }) => (reviews === undefined ? [] : [`- Review of ${documentType}: ${reviews.map(reviewText).join('; ')}`, ''])),
      'Costs are estimates from list prices.',
      '',
    );
  } else if (!failed) {
    lines.push(`No article. Stop reason: ${record?.stopReason ?? 'none'}.`, '');
  }
  return lines.join('\n');
}
