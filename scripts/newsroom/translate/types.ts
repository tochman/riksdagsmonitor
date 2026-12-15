/**
 * @module scripts/newsroom/translate/types
 * @description Types and limits of the Swedish translation (US-0508, unit U3),
 * and the one place that turns a mismatch into text. A mismatch is always one
 * line of bounded length, because its text can come from an article or from a
 * Claude reply (BR1.8, NFR8.1, security-design §2).
 */

import type { Outcome } from '../shared/types.js';

/** Longest English article body that is translated; a longer one is not sent (BR1.9). */
export const MAX_ENGLISH_CHARS = 36_000;

/** Longest text the check reads; a longer one gets one `length` mismatch (security-design §5). */
export const MAX_CHECK_CHARS = 80_000;

/** Largest first reply, in output tokens, whose Swedish text is sent back for repair (security-design §1). */
export const MAX_REPAIR_SWEDISH_TOKENS = 17_500;

/** Largest list of original quotations sent with an article; it fits beside the longest article. */
export const MAX_ORIGINALS_CHARS = 4_000;

/** Size limit of the instructions and glossary together (NFR1.3). */
export const MAX_SYSTEM_CHARS = 10_500;

/** Most mismatches kept in a result (BR1.8). */
export const MAX_MISMATCHES = 50;

/** Longest mismatch detail, and longest mismatch line, in characters (BR1.8). */
export const MAX_MISMATCH_CHARS = 200;

/** The only file the translator leaves in a run folder (BR1.5). */
export const SWEDISH_ARTICLE_FILE = 'article.sv.md';

/** One English article from U4, exactly as it will be published (entities.md). */
export interface EnglishArticle {
  articleId: string;
  /** The article's run folder; `article.sv.md` is written here. */
  folder: string;
  title: string;
  description: string;
  /** May start with a front matter block, which is neither counted nor sent. */
  markdown: string;
  /**
   * Swedish words from the documents, one line each as `<dokId>: <words>`.
   * When given, a longer quotation in the translation must stand in them.
   */
  originals?: readonly string[];
}

/** The three texts that are translated. */
export interface ArticleTexts {
  title: string;
  description: string;
  body: string;
}

/** What the check compares; a title or description is compared only when both sides have it. */
export type CheckedTexts = Pick<ArticleTexts, 'body'> & Partial<ArticleTexts>;

/** A Swedish article on disk; it exists only after it passed the check. */
export interface SwedishArticle {
  articleId: string;
  path: string;
  attempt: 1 | 2;
}

/** The checks, in the order their mismatches are reported. */
export type MismatchCheck =
  | 'format'
  | 'headings'
  | 'links'
  | 'document-references'
  | 'figures'
  | 'blocks'
  | 'length'
  | 'quotations'
  | 'english-left';

/** One difference between the two versions. */
export interface Mismatch {
  check: MismatchCheck;
  kind: 'missing' | 'extra' | 'different';
  /** One line of at most {@link MAX_MISMATCH_CHARS} characters. */
  detail: string;
}

/** At most {@link MAX_MISMATCHES} mismatches, and how many more there were. */
export interface MismatchList {
  mismatches: Mismatch[];
  leftOut: number;
}

/** The outcome of checking one Swedish text against its English source. */
export interface TranslationCheckResult extends MismatchList {
  /** True exactly when there is no mismatch. */
  passed: boolean;
}

/** What U4 gets back for one article; a failure is returned, never thrown (BR1.7). */
export type TranslationResult =
  | { ok: true; article: SwedishArticle; attempts: 1 | 2 }
  | { ok: false; reason: 'too-long'; attempts: 0 }
  | { ok: false; reason: 'call-failed'; attempts: 1 | 2; callOutcome: Outcome }
  | ({ ok: false; reason: 'check-failed'; attempts: 2 } & MismatchList);

/** Makes `text` one line of at most `max` characters, without control characters. */
export function oneLine(text: string, max: number = MAX_MISMATCH_CHARS): string {
  // Cut first, so that a very long text costs no more than a short one.
  const line = text.slice(0, max * 2).replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').trim();
  if (line.length <= max && text.length <= max * 2) return line;
  return `${line.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, '')}…`;
}

/** Builds a mismatch with a bounded, one-line detail. */
export function makeMismatch(check: MismatchCheck, kind: Mismatch['kind'], detail: string): Mismatch {
  return { check, kind, detail: oneLine(detail) };
}

/** Keeps the first {@link MAX_MISMATCHES} mismatches and counts the rest. */
export function boundMismatches(all: readonly Mismatch[]): MismatchList {
  return { mismatches: all.slice(0, MAX_MISMATCHES), leftOut: Math.max(0, all.length - MAX_MISMATCHES) };
}

/**
 * The mismatches as text, one line each and, when some were left out, a last
 * line with their number. Every line starts with the check's name, so a text
 * from an article can never start a line (security-design §2).
 */
export function mismatchLines({ mismatches, leftOut }: MismatchList): string[] {
  const lines = mismatches.map((item) => oneLine(`${item.check}: ${item.kind} ${item.detail}`));
  return leftOut === 0 ? lines : [...lines, `and ${leftOut} more differences`];
}
