/**
 * @module scripts/newsroom/review/outcome
 * @description How the two reviews of an article ended, as the run log holds
 * them (US-0209: FR3.1, FR3.2, FR5.1, FR5.2, FR6.2), and the one question the
 * publish job asks: does this article need a draft? The push step loads this
 * module, so it imports only the light guards.
 */

import { isCount, isRecord } from '../bundle/guards.js';

/** The reviewers, in the order they are reported. The names are also the agents in the run log. */
export const REVIEWERS = ['cold-reader', 'source-reviewer'] as const;
export type Reviewer = (typeof REVIEWERS)[number];

/** The reviewers as a person reads them. */
export const REVIEWER_NAMES: Readonly<Record<Reviewer, string>> = { 'cold-reader': 'cold reader', 'source-reviewer': 'source reviewer' };

/** A blocks publishing, B should be corrected, C could be better (FR3.1). */
export const REVIEW_GRADES = ['A', 'B', 'C'] as const;
export type ReviewGrade = (typeof REVIEW_GRADES)[number];

/** What a finding is about. */
export const REVIEW_KINDS = [
  'unsupported',
  'cannot-be-checked',
  'smoothed-disagreement',
  'judges-politics',
  'cannot-be-false',
  'unclear',
  'hesitation',
  'contradiction',
  'other',
] as const;
export type ReviewKind = (typeof REVIEW_KINDS)[number];

/** Maximum sizes, in characters or items. */
export const MAX_REVIEW_FINDINGS = 15;
export const MAX_UNDERSTOOD_CHARS = 800;
export const MAX_QUOTE_CHARS = 300;
export const MAX_EXPLANATION_CHARS = 400;
export const MAX_REVIEW_DETAIL_CHARS = 200;
export const MAX_ANSWER_CHARS = 250;

/** What became of an A or B finding: the writer changed the text, kept it for a reason, or the finding is still open. */
export const ANSWER_DECISIONS = ['corrected', 'rejected', 'open'] as const;

/** The writer's answer to a finding, or why there is none. */
export interface FindingAnswer {
  decision: (typeof ANSWER_DECISIONS)[number];
  reason: string;
}

/** A number of findings for each grade. */
export type GradeCounts = Record<ReviewGrade, number>;

export const NONE_LEFT_OUT: Readonly<GradeCounts> = Object.freeze({ A: 0, B: 0, C: 0 });

/** One thing a reviewer found. */
export interface ReviewFinding {
  grade: ReviewGrade;
  kind: ReviewKind;
  /** The passage from the article; empty when the finding is about no single passage. */
  quote: string;
  /** Whether the passage stands in the article. */
  quoteFound: boolean;
  explanation: string;
  /** Present at every A and B finding of a ready article; a C finding is never answered. */
  answer?: FindingAnswer;
}

/** How one review ended. */
export interface ReviewOutcome {
  reviewer: Reviewer;
  /** A review without a usable report is missing, which never means "no findings" (FR6.2). */
  status: 'reported' | 'missing';
  /** Present exactly when missing: why, in words a maintainer can read. */
  detail?: string;
  /** Present exactly when the cold reader reported: what it understood the article to say. */
  understood?: string;
  /** Sorted A, B, C. */
  findings: ReviewFinding[];
  /** Findings beyond the first {@link MAX_REVIEW_FINDINGS}. */
  leftOut: GradeCounts;
}

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

function isText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value !== '' && value.length <= max;
}

function isGradeCounts(value: unknown): value is GradeCounts {
  return isRecord(value) && REVIEW_GRADES.every((grade) => isCount(value[grade]));
}

const total = (counts: GradeCounts): number => REVIEW_GRADES.reduce((sum, grade) => sum + counts[grade], 0);

function isAnswer(value: unknown): value is FindingAnswer {
  return isRecord(value) && isOneOf(ANSWER_DECISIONS, value.decision) && isText(value.reason, MAX_ANSWER_CHARS);
}

function isFinding(value: unknown): value is ReviewFinding {
  return isRecord(value)
    && isOneOf(REVIEW_GRADES, value.grade)
    && isOneOf(REVIEW_KINDS, value.kind)
    && !(value.kind === 'cannot-be-checked' && value.grade === 'A')
    && (value.quote === '' ? value.quoteFound === false : isText(value.quote, MAX_QUOTE_CHARS) && typeof value.quoteFound === 'boolean')
    && isText(value.explanation, MAX_EXPLANATION_CHARS)
    && (value.answer === undefined || (value.grade !== 'C' && isAnswer(value.answer)));
}

function isReview(value: unknown): value is ReviewOutcome {
  if (!isRecord(value) || !isOneOf(REVIEWERS, value.reviewer)) return false;
  const { reviewer, status, detail, understood, findings, leftOut } = value;
  if (!Array.isArray(findings) || findings.length > MAX_REVIEW_FINDINGS || !findings.every(isFinding) || !isGradeCounts(leftOut)) return false;
  if (status === 'missing') return isText(detail, MAX_REVIEW_DETAIL_CHARS) && understood === undefined && findings.length === 0 && total(leftOut) === 0;
  return status === 'reported'
    && detail === undefined
    && (reviewer === 'cold-reader' ? isText(understood, MAX_UNDERSTOOD_CHARS) : understood === undefined)
    && (total(leftOut) === 0 || findings.length === MAX_REVIEW_FINDINGS);
}

/** True for exactly one valid review of each reviewer, in order, so that a forgotten one never passes for a clean one. */
export function isReviewList(value: unknown): value is ReviewOutcome[] {
  return Array.isArray(value)
    && value.length === REVIEWERS.length
    && value.every((review, index) => isReview(review) && review.reviewer === REVIEWERS[index]);
}

/** All findings of a review for each grade, also those that were left out. */
export function gradeCounts({ findings, leftOut }: ReviewOutcome): GradeCounts {
  const count = (grade: ReviewGrade): number => leftOut[grade] + findings.filter((finding) => finding.grade === grade).length;
  return { A: count('A'), B: count('B'), C: count('C') };
}

/** Whether an article with these reviews must not be published as it is: an A finding, also one the writer has answered, or a review that is missing (FR5.1, FR5.2). */
export function needsDraft(reviews: readonly ReviewOutcome[] = []): boolean {
  return REVIEWERS.some((reviewer) => {
    const review = reviews.find((candidate) => candidate.reviewer === reviewer);
    return review === undefined || review.status === 'missing' || gradeCounts(review).A > 0;
  });
}
