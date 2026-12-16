/**
 * @module tests/newsroom/review/reviews
 * @description Review outcomes as analyse leaves them in the run log
 * (US-0209), for every test that needs an article with its reviews.
 */

import { NONE_LEFT_OUT, type Reviewer, type ReviewFinding, type ReviewOutcome } from '../../../scripts/newsroom/review/outcome.js';

/** One finding about a passage that stands in the article. */
export function makeFinding(change: Partial<ReviewFinding> = {}): ReviewFinding {
  return { grade: 'B', kind: 'unclear', quote: 'The plan is open.', quoteFound: true, explanation: 'It does not say which plan.', ...change };
}

/** A complete review without findings. */
export function makeReview(reviewer: Reviewer, change: Partial<ReviewOutcome> = {}): ReviewOutcome {
  return {
    reviewer,
    status: 'reported',
    ...(reviewer === 'cold-reader' ? { understood: 'The state would pay more for rail upkeep.' } : {}),
    findings: [],
    leftOut: { ...NONE_LEFT_OUT },
    ...change,
  };
}

/** A review that gave no report. */
export function missingReview(reviewer: Reviewer, detail = 'Claude did not answer in time (timeout)'): ReviewOutcome {
  return { reviewer, status: 'missing', detail, findings: [], leftOut: { ...NONE_LEFT_OUT } };
}

/** Both reviews, complete and without findings. */
export const cleanReviews = (): ReviewOutcome[] => [makeReview('cold-reader'), makeReview('source-reviewer')];
