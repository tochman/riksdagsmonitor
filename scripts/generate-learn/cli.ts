/**
 * @module Infrastructure/GenerateLearn/Cli
 * @description The Learn generator and its command-line runner. It reads
 * `content/learn/{en,sv}.json`, checks the five required lessons and their
 * votes against the CIA ballot export (a vote outside the term fails the
 * build, naming the lesson and the vote), and writes `learn/index.html`
 * plus one page per lesson and language.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { loadBallotVotes, resolveArticleVotes } from '../render-lib/article-votes.js';
import {
  LESSON_LANGUAGES,
  LessonContentError,
  assertRequiredLessons,
  parseLessonFile,
  type Lesson,
  type LessonLanguage,
} from './lessons.js';
import { renderLearnIndex } from './render-index.js';
import { lessonFileName, renderLessonPage } from './render-lesson.js';
import { referenceDateFor, validateLessonVotes, type ReferenceDate } from './validate.js';

const ROOT = join(import.meta.dirname, '..', '..');

/** Where the Learn generator reads and writes. */
export interface GenerateLearnOptions {
  readonly contentDir: string;
  readonly ballotCsv: string;
  /** The `learn/` folder the pages go into. */
  readonly outDir: string;
  readonly today: string;
}

/** What was written. */
export interface GenerateLearnResult extends ReferenceDate {
  readonly pages: number;
}

function readLessons(dir: string, lang: LessonLanguage): Lesson[] {
  const file = join(dir, `${lang}.json`);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error: unknown) {
    throw new LessonContentError(`Cannot read the ${lang} lessons ${file}: ${(error as Error).message}`);
  }
  const lessons = parseLessonFile(raw, lang);
  assertRequiredLessons(lessons, lang);
  return lessons;
}

/** Check the lessons and write the Learn pages. Throws on any content or vote problem. */
export function generateLearn(opts: GenerateLearnOptions): GenerateLearnResult {
  const lessons = { en: readLessons(opts.contentDir, 'en'), sv: readLessons(opts.contentDir, 'sv') };
  const votes = loadBallotVotes(opts.ballotCsv);
  const reference = referenceDateFor(votes, opts.today);
  for (const lang of LESSON_LANGUAGES) validateLessonVotes(lessons[lang], votes, reference.date);

  mkdirSync(opts.outDir, { recursive: true });
  writeFileSync(join(opts.outDir, 'index.html'), renderLearnIndex(lessons));
  let pages = 1;
  for (const lang of LESSON_LANGUAGES) {
    for (const lesson of lessons[lang]) {
      const resolved = resolveArticleVotes(lesson.votes, votes, `content/learn/${lang}.json lesson ${lesson.number}`);
      writeFileSync(join(opts.outDir, lessonFileName(lesson, lang)), renderLessonPage(lesson, lang, resolved));
      pages += 1;
    }
  }
  return { ...reference, pages };
}

/** Default paths, in the repository. */
export const LEARN_PATHS: Omit<GenerateLearnOptions, 'today'> = {
  contentDir: join(ROOT, 'content', 'learn'),
  ballotCsv: join(ROOT, 'cia-data', 'view_riksdagen_committee_ballot_decision_party_summary.csv'),
  outDir: join(ROOT, 'learn'),
};

/** Run the generator and return the exit code. */
export function runGenerateLearn(
  today: string = new Date().toISOString().slice(0, 10),
  paths: Omit<GenerateLearnOptions, 'today'> = LEARN_PATHS,
): number {
  try {
    const result = generateLearn({ ...paths, today });
    if (!result.isCalendarTerm) {
      console.warn(`generate-learn: the ballot data has no votes from the current term yet; lessons were checked against the term of its newest vote (${result.date})`);
    }
    console.log(`generate-learn: wrote ${result.pages} pages`);
    return 0;
  } catch (error: unknown) {
    console.error(`generate-learn: ${(error as Error).message}`);
    return 1;
  }
}
