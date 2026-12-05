/**
 * @module Infrastructure/GenerateLearn/Lessons
 * @description The Learn lessons as data (LearnSection, U4, US9.1, US9.2).
 * `content/learn/en.json` and `content/learn/sv.json` each hold five
 * lessons; this module types them and checks their shape, failing with the
 * file's language and the lesson number named.
 *
 * Lessons are data, not Markdown, because the project adds no Markdown files
 * unless asked. The texts are AI drafts that the maintainer approves (see
 * TRANSLATION_GUIDE.md).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** The languages lessons are written in. */
export type LessonLanguage = 'en' | 'sv';

export const LESSON_LANGUAGES: readonly LessonLanguage[] = ['en', 'sv'];

/** The five lessons Learn must have, in order (AC9.1.2). */
export const REQUIRED_LESSON_SLUGS: readonly string[] = [
  'who-the-349-members-are',
  'how-a-bill-becomes-law',
  'what-a-committee-does',
  'how-a-government-is-formed',
  'reading-the-data-yourself',
];

/** A block of lesson text. */
export type LessonBlock =
  | { readonly type: 'paragraph'; readonly text: string }
  | { readonly type: 'heading'; readonly text: string }
  | { readonly type: 'list'; readonly items: readonly string[] };

/** A link from a lesson to a dashboard, an article or a page. */
export interface LessonLink {
  readonly href: string;
  readonly label: string;
}

/** One lesson. */
export interface Lesson {
  readonly number: number;
  readonly slug: string;
  readonly title: string;
  /** One line, shown in the lesson list. */
  readonly summary: string;
  readonly readingMinutes: number;
  readonly body: readonly LessonBlock[];
  /** Vote ids (`ballotId:concern`) from the CIA ballot export; at least one (AC9.2.1). */
  readonly votes: readonly string[];
  readonly links: readonly LessonLink[];
  /** Shown under "Questions to discuss" at the end (AC9.2.2). */
  readonly discussionQuestions: readonly string[];
}

/** A lesson file that cannot be used. */
export class LessonContentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LessonContentError';
  }
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function stringList(value: unknown): string[] | null {
  return Array.isArray(value) && value.every(nonEmptyString) ? value : null;
}

function parseBlock(raw: unknown): LessonBlock | null {
  if (!isObject(raw)) return null;
  if ((raw.type === 'paragraph' || raw.type === 'heading') && nonEmptyString(raw.text)) {
    return { type: raw.type, text: raw.text };
  }
  if (raw.type === 'list') {
    const items = stringList(raw.items);
    return items && items.length > 0 ? { type: 'list', items } : null;
  }
  return null;
}

function parseLink(raw: unknown): LessonLink | null {
  return isObject(raw) && nonEmptyString(raw.href) && nonEmptyString(raw.label) ? { href: raw.href, label: raw.label } : null;
}

function parseLesson(raw: unknown, where: string): Lesson {
  const fail = (what: string): never => {
    throw new LessonContentError(`${where}: ${what}`);
  };
  if (!isObject(raw)) return fail('is not an object');
  if (!Number.isInteger(raw.number)) fail('has no lesson number');
  if (!nonEmptyString(raw.slug) || !/^[a-z0-9-]+$/.test(raw.slug)) fail('has no valid slug');
  if (!nonEmptyString(raw.title)) fail('has no title');
  if (!nonEmptyString(raw.summary)) fail('has no summary');
  if (typeof raw.readingMinutes !== 'number' || !(raw.readingMinutes > 0)) fail('has no reading time');
  const body = Array.isArray(raw.body) ? raw.body.map(parseBlock) : null;
  if (!body || body.length === 0 || body.some((b) => b === null)) fail('has no valid body text');
  const votes = stringList(raw.votes);
  if (!votes) fail('has no valid list of votes');
  const links = Array.isArray(raw.links) ? raw.links.map(parseLink) : null;
  if (!links || links.some((l) => l === null)) fail('has an invalid link');
  const questions = stringList(raw.discussionQuestions);
  if (!questions || questions.length === 0) fail('has no discussion questions');
  return {
    number: raw.number as number,
    slug: raw.slug as string,
    title: raw.title as string,
    summary: raw.summary as string,
    readingMinutes: raw.readingMinutes as number,
    body: body as LessonBlock[],
    votes: votes as string[],
    links: links as LessonLink[],
    discussionQuestions: questions as string[],
  };
}

/**
 * Parse and check a lesson file: the right language, lessons numbered from 1,
 * and every lesson complete. Throws {@link LessonContentError} naming the
 * language and the lesson.
 */
export function parseLessonFile(raw: unknown, lang: LessonLanguage): Lesson[] {
  if (!isObject(raw) || raw.language !== lang) {
    throw new LessonContentError(`The ${lang} lesson file must say "language": "${lang}"`);
  }
  if (!Array.isArray(raw.lessons)) throw new LessonContentError(`The ${lang} lesson file has no lessons list`);
  const lessons = raw.lessons.map((item, i) => {
    const number = isObject(item) && Number.isInteger(item.number) ? item.number : i + 1;
    return parseLesson(item, `${lang} lesson ${String(number)}`);
  });
  lessons.forEach((lesson, i) => {
    if (lesson.number !== i + 1) {
      throw new LessonContentError(`${lang} lesson ${lesson.number} is out of order: expected lesson ${i + 1}`);
    }
  });
  return lessons;
}

/**
 * Check that a language has the five required lessons in order (AC9.1.1,
 * AC9.1.2). Throws naming the first missing or misplaced lesson.
 */
export function assertRequiredLessons(lessons: readonly Lesson[], lang: LessonLanguage): void {
  REQUIRED_LESSON_SLUGS.forEach((slug, i) => {
    if (lessons[i]?.slug !== slug) {
      throw new LessonContentError(`${lang} lesson ${i + 1} must be "${slug}", found "${lessons[i]?.slug ?? 'nothing'}"`);
    }
  });
}
