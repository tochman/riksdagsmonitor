/**
 * @module scripts/newsroom/review/guides
 * @description The reviewers' guides in `guides/*.md` (US-0209: FR2.1 to
 * FR2.5, FR3.1). They are read and checked before the first Claude call, as
 * the specialists' are, so a broken one costs nothing.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { readGuide } from '../analyse/roles.js';
import { REVIEWERS, type Reviewer } from './outcome.js';

/** The longest guide: with it, the longest article fits the cold reader's input cap. */
export const MAX_REVIEW_GUIDE_CHARS = 6_000;

const GUIDE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'guides');

/** Reads and checks the guides of both reviewers. */
export function readReviewGuides(dir: string = GUIDE_DIR): ReadonlyMap<Reviewer, string> {
  return new Map(REVIEWERS.map((reviewer) => [reviewer, readGuide(dir, `${reviewer}.md`, MAX_REVIEW_GUIDE_CHARS)]));
}

/** Reads and checks the weekly reader's guide. */
export function readWeeklyGuide(dir: string = GUIDE_DIR): string {
  return readGuide(dir, 'weekly-reader.md', MAX_REVIEW_GUIDE_CHARS);
}
