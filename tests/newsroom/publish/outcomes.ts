/**
 * @module tests/newsroom/publish/outcomes
 * @description Article outcomes as analyse leaves them in the run log, for
 * the tests of the publish job.
 */

import type { ArticleOutcome, ArticleType } from '../../../scripts/newsroom/analyse/outcome.js';
import { cleanReviews } from '../review/reviews.js';

export const DATE = '2026-12-15';

/** A ready outcome with a small list of files. */
export function ready(documentType: ArticleType, change: Partial<ArticleOutcome> = {}): ArticleOutcome {
  return {
    articleId: `${DATE}-${documentType}`,
    documentType,
    status: 'ready',
    folder: `articles/${documentType}`,
    files: ['executive-brief.md', 'article.md', 'article.sv.md', 'evidence.json'],
    title: `Title of ${documentType}`,
    words: 1_000,
    specialists: [{ roleId: 'documents', status: 'answered' }],
    gate: [{ attempt: 1, passed: true, failures: [], leftOut: 0 }],
    translation: { ok: true, attempts: 1 },
    reviews: cleanReviews(),
    ...change,
  };
}

/** An article that was started and dropped. */
export function dropped(documentType: ArticleType, change: Partial<ArticleOutcome> = {}): ArticleOutcome {
  return {
    articleId: `${DATE}-${documentType}`,
    documentType,
    status: 'dropped',
    reason: 'gate-failed',
    detail: '3 failures after the repair',
    specialists: [{ roleId: 'documents', status: 'answered' }, { roleId: 'economy', status: 'failed', failure: 'call-failed', detail: 'timeout' }],
    gate: [],
    ...change,
  };
}

/** An article that was never started. */
export function skipped(documentType: ArticleType, change: Partial<ArticleOutcome> = {}): ArticleOutcome {
  return { articleId: `${DATE}-${documentType}`, documentType, status: 'skipped', reason: 'cost', specialists: [], gate: [], ...change };
}
