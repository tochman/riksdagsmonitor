/**
 * @module tests/newsroom/review/outcome
 * @description The review outcomes in the run log, their guard, and the one
 * question the publish job asks (US-0209: FR3.1, FR3.2, FR5.1, FR5.2, FR6.2).
 */

import { describe, expect, it } from 'vitest';

import {
  MAX_EXPLANATION_CHARS,
  MAX_QUOTE_CHARS,
  MAX_REVIEW_FINDINGS,
  MAX_UNDERSTOOD_CHARS,
  gradeCounts,
  isReviewList,
  needsDraft,
  type ReviewOutcome,
} from '../../../scripts/newsroom/review/outcome.js';
import { cleanReviews, makeFinding, makeReview, missingReview } from './reviews.js';

const cold = (change: Partial<Record<keyof ReviewOutcome, unknown>>): unknown[] => [{ ...makeReview('cold-reader'), ...change }, makeReview('source-reviewer')];
const withFinding = (change: Record<string, unknown>): unknown[] => cold({ findings: [{ ...makeFinding(), ...change }] });

describe('isReviewList', () => {
  it('accepts both reviews, reported or missing, with findings about a passage or about none', () => {
    expect(isReviewList(cleanReviews())).toBe(true);
    expect(isReviewList([missingReview('cold-reader'), makeReview('source-reviewer', {
      findings: [makeFinding({ grade: 'A', kind: 'unsupported' }), makeFinding({ kind: 'smoothed-disagreement', quote: '', quoteFound: false })],
    })])).toBe(true);
  });

  it.each<[string, unknown]>([
    ['no list', undefined],
    ['no review at all', []],
    ['only one review', [makeReview('cold-reader')]],
    ['the same reviewer twice', [makeReview('cold-reader'), makeReview('cold-reader')]],
    ['an unknown reviewer', cold({ reviewer: 'writer' })],
    ['an unknown status', cold({ status: 'clean' })],
    ['a missing review without its reason', cold({ status: 'missing', understood: undefined })],
    ['a missing review with findings', [{ ...missingReview('cold-reader'), findings: [makeFinding()] }, makeReview('source-reviewer')]],
    ['a reported review with a reason', cold({ detail: 'timeout' })],
    ['a cold reader without its account', cold({ understood: undefined })],
    ['an account that is too long', cold({ understood: 'x'.repeat(MAX_UNDERSTOOD_CHARS + 1) })],
    ['a source reviewer with an account', [makeReview('cold-reader'), makeReview('source-reviewer', { understood: 'x' })]],
    ['no findings field', cold({ findings: undefined })],
    ['too many findings', cold({ findings: Array.from({ length: MAX_REVIEW_FINDINGS + 1 }, () => makeFinding()) })],
    ['no count of what was left out', cold({ leftOut: undefined })],
    ['findings left out of a short list', cold({ leftOut: { A: 1, B: 0, C: 0 } })],
    ['an unknown grade', withFinding({ grade: 'D' })],
    ['an unknown kind', withFinding({ kind: 'praise' })],
    ['"cannot be checked" with grade A', withFinding({ grade: 'A', kind: 'cannot-be-checked' })],
    ['a passage that is too long', withFinding({ quote: 'x'.repeat(MAX_QUOTE_CHARS + 1) })],
    ['no passage that was found', withFinding({ quote: '', quoteFound: true })],
    ['an unknown answer', withFinding({ answer: { decision: 'ignored', reason: 'x' } })],
    ['an answer without a reason', withFinding({ answer: { decision: 'corrected', reason: '' } })],
    ['an answer at a C finding', withFinding({ grade: 'C', answer: { decision: 'corrected', reason: 'x' } })],
    ['an empty explanation', withFinding({ explanation: '' })],
    ['an explanation that is too long', withFinding({ explanation: 'x'.repeat(MAX_EXPLANATION_CHARS + 1) })],
  ])('refuses %s', (_name, value) => {
    expect(isReviewList(value)).toBe(false);
  });
});

describe('needsDraft', () => {
  it('is false for B and C findings only', () => {
    expect(needsDraft(cleanReviews())).toBe(false);
    expect(needsDraft([makeReview('cold-reader', { findings: [makeFinding({ grade: 'C' })] }), makeReview('source-reviewer', { findings: [makeFinding()] })])).toBe(false);
  });

  it('is true for an A finding of either reviewer, and for a missing review', () => {
    expect(needsDraft([makeReview('cold-reader', { findings: [makeFinding({ grade: 'A' })] }), makeReview('source-reviewer')])).toBe(true);
    expect(needsDraft([makeReview('cold-reader'), makeReview('source-reviewer', { findings: [makeFinding(), makeFinding({ grade: 'A' })] })])).toBe(true);
    expect(needsDraft([makeReview('cold-reader'), missingReview('source-reviewer')])).toBe(true);
  });

  it('is true for an A finding that the writer says it has corrected, since nobody has checked that', () => {
    const answer = { decision: 'corrected' as const, reason: 'Taken out.' };
    expect(needsDraft([makeReview('cold-reader'), makeReview('source-reviewer', { findings: [makeFinding({ grade: 'A', answer })] })])).toBe(true);
  });

  it('is true when there are no reviews, because then they are missing', () => {
    expect(needsDraft(undefined)).toBe(true);
    expect(needsDraft([])).toBe(true);
  });
});

describe('gradeCounts', () => {
  it('counts the findings that were kept and those that were left out', () => {
    const findings = Array.from({ length: MAX_REVIEW_FINDINGS }, (_value, index) => makeFinding({ grade: index < 2 ? 'A' : 'B' }));
    expect(gradeCounts(makeReview('source-reviewer', { findings, leftOut: { A: 0, B: 3, C: 1 } }))).toEqual({ A: 2, B: 16, C: 1 });
  });
});
