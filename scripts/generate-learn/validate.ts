/**
 * @module Infrastructure/GenerateLearn/Validate
 * @description Checks that every lesson uses a real vote from this term
 * (LearnSection, U4, AC9.2.1). A lesson with no vote, a vote id that is not
 * in the CIA ballot export, or a vote from an earlier term fails the build,
 * naming the lesson and the vote.
 *
 * "This term" is the term of a reference date. It is today's term when the
 * ballot export has votes from it. The CIA export lags behind the Riksdag
 * (in December 2026 its newest vote is from February 2025, in the 2022–2026
 * term, while the 2026–2030 term began on 2026-09-28), so when the export
 * has no vote from today's term the reference is its newest vote: the
 * newest term the data covers. {@link referenceDateFor} says which it used,
 * so the CLI can warn. When a refreshed export brings votes from the new
 * term, lessons that still use old votes fail the build until they are
 * updated.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { termFor } from '../../src/browser/shared/analytics/periods.js';
import type { VoteLookup } from '../render-lib/article-votes.js';
import { LessonContentError, type Lesson } from './lessons.js';

export type { VoteLookup } from '../render-lib/article-votes.js';

/** The reference date for "this term", and whether it is today's term. */
export interface ReferenceDate {
  readonly date: string;
  readonly isCalendarTerm: boolean;
}

/** The date of a vote (the first party row's vote date). */
export function voteDate(votes: VoteLookup, voteId: string): string | null {
  const parties = votes.get(voteId);
  if (!parties) return null;
  const first = parties.values().next();
  return first.done ? null : first.value.voteDate;
}

function newestVoteDate(votes: VoteLookup): string | null {
  let newest: string | null = null;
  for (const id of votes.keys()) {
    const date = voteDate(votes, id);
    if (date && (newest === null || date > newest)) newest = date;
  }
  return newest;
}

/**
 * Today when the export has a vote from today's term; otherwise the newest
 * vote in the export. Throws when the export has no votes at all.
 */
export function referenceDateFor(votes: VoteLookup, today: string): ReferenceDate {
  const newest = newestVoteDate(votes);
  if (newest === null) throw new LessonContentError('The ballot data has no votes, so lessons cannot show real votes');
  const current = termFor(today);
  const newestTerm = termFor(newest);
  if (current && newestTerm && current.start === newestTerm.start) return { date: today, isCalendarTerm: true };
  return { date: newest, isCalendarTerm: false };
}

/**
 * Check every lesson's votes: at least one, each in the ballot data and in
 * the term of `referenceDate`. Throws {@link LessonContentError}.
 */
export function validateLessonVotes(lessons: readonly Lesson[], votes: VoteLookup, referenceDate: string): void {
  const term = termFor(referenceDate);
  if (!term) throw new LessonContentError(`No parliamentary term is known for ${referenceDate}`);
  for (const lesson of lessons) {
    if (lesson.votes.length === 0) {
      throw new LessonContentError(`Lesson ${lesson.number} ("${lesson.title}") must use at least one real vote from the ${term.id} term`);
    }
    for (const voteId of lesson.votes) {
      const date = voteDate(votes, voteId);
      if (date === null) {
        throw new LessonContentError(`Lesson ${lesson.number} ("${lesson.title}") uses vote ${voteId}, which is not in the ballot data`);
      }
      if (termFor(date)?.start !== term.start) {
        throw new LessonContentError(`Lesson ${lesson.number} ("${lesson.title}") uses vote ${voteId} from ${date}, which is not in the ${term.id} term`);
      }
    }
  }
}
