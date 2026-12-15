/**
 * @module scripts/newsroom/translate/translator
 * @description `translateArticle()`: one Claude call for the whole article, a
 * check, and at most one second attempt (US-0508, W1 and W2: BR1.1, BR1.5 to
 * BR1.9). It writes `article.sv.md` only with a text that passed the check,
 * and leaves nothing behind otherwise. A failed translation is returned with
 * its reason; only a file error is thrown.
 */

import fs from 'node:fs';
import path from 'node:path';

import type { ClaudeGateway } from '../claude/gateway.js';
import type { Outcome } from '../shared/types.js';
import { checkTranslation } from './check.js';
import { splitFrontMatter, swedishDocument } from './front-matter.js';
import { buildRepairRequest, buildRequest, parseReply } from './prompt.js';
import {
  MAX_ENGLISH_CHARS,
  MAX_REPAIR_SWEDISH_TOKENS,
  SWEDISH_ARTICLE_FILE,
  type ArticleTexts,
  type EnglishArticle,
  type MismatchList,
  type TranslationResult,
} from './types.js';

/** The label of the translator's calls in the run log. */
const AGENT = 'translator';

/** After these outcomes U1 would refuse a second call as well (BR1.6). */
const FINAL_OUTCOMES: ReadonlySet<Outcome> = new Set<Outcome>(['refused-by-budget', 'monthly-limit', 'out-of-time']);

/** The file operations the translator uses; tests replace them to inject a failure. */
export interface FileOps {
  /** Removes a file; a file that is not there is no error. */
  removeSync(file: string): void;
  writeFileSync(file: string, data: string): void;
  renameSync(from: string, to: string): void;
}

/** The real file operations. */
export const nodeFileOps: FileOps = {
  removeSync: (file) => fs.rmSync(file, { force: true }),
  writeFileSync: (file, data) => fs.writeFileSync(file, data),
  renameSync: (from, to) => fs.renameSync(from, to),
};

/** What the translator needs. */
export interface TranslatorDeps {
  gateway: Pick<ClaudeGateway, 'callClaude'>;
  ops?: FileOps;
}

/** How one attempt ended. */
type Attempt =
  | { status: 'passed'; swedish: ArticleTexts }
  | { status: 'call-failed'; outcome: Outcome }
  /** `swedish` is missing when no text could be read from the reply. */
  | { status: 'check-failed'; swedish?: ArticleTexts; outputTokens: number; differences: MismatchList };

/** Makes one call and checks its reply. */
async function attempt(
  gateway: TranslatorDeps['gateway'],
  kind: 'translation' | 'translation-repair',
  articleId: string,
  english: ArticleTexts,
  request: ReturnType<typeof buildRequest>,
  originals?: readonly string[],
): Promise<Attempt> {
  const result = await gateway.callClaude(kind, AGENT, articleId, request);
  if (!result.ok) return { status: 'call-failed', outcome: result.outcome };
  const outputTokens = result.reply.usage.output_tokens;
  const parsed = parseReply(result.text);
  if (!parsed.ok) return { status: 'check-failed', outputTokens, differences: { mismatches: [parsed.mismatch], leftOut: 0 } };
  const { passed, mismatches, leftOut } = checkTranslation(english, parsed.texts, originals);
  if (passed) return { status: 'passed', swedish: parsed.texts };
  return { status: 'check-failed', swedish: parsed.texts, outputTokens, differences: { mismatches, leftOut } };
}

/** The second request, with as much of the first attempt as is of use (BR1.6, security-design §1). */
function repairRequest(english: ArticleTexts, first: Exclude<Attempt, { status: 'passed' }>, originals?: readonly string[]): ReturnType<typeof buildRequest> {
  if (first.status === 'call-failed' || first.swedish === undefined) return buildRepairRequest(english, undefined, undefined, originals);
  const swedish = first.outputTokens > MAX_REPAIR_SWEDISH_TOKENS ? undefined : first.swedish;
  return buildRepairRequest(english, swedish, first.differences, originals);
}

/** Writes through a temporary file, and removes it when that fails. */
function writeFile(file: string, temporary: string, data: string, ops: FileOps): void {
  try {
    ops.writeFileSync(temporary, data);
    ops.renameSync(temporary, file);
  } catch (error) {
    try {
      ops.removeSync(temporary);
    } catch {
      // The first error says what went wrong; the next translation removes the file.
    }
    throw error;
  }
}

/**
 * Translates one English article to Swedish. Returns the written article, or
 * the reason there is none; throws only when a file cannot be removed or
 * written.
 */
export async function translateArticle(article: EnglishArticle, { gateway, ops = nodeFileOps }: TranslatorDeps): Promise<TranslationResult> {
  const { articleId, folder, title, description, markdown, originals } = article;
  const file = path.join(folder, SWEDISH_ARTICLE_FILE);
  const temporary = `${file}.tmp`;
  ops.removeSync(file);
  ops.removeSync(temporary);

  const { frontMatter, body } = splitFrontMatter(markdown);
  if (body.length > MAX_ENGLISH_CHARS) return { ok: false, reason: 'too-long', attempts: 0 };
  const english: ArticleTexts = { title, description, body };
  const finish = (swedish: ArticleTexts, attempts: 1 | 2): TranslationResult => {
    writeFile(file, temporary, swedishDocument(frontMatter, swedish), ops);
    return { ok: true, article: { articleId, path: file, attempt: attempts }, attempts };
  };

  const first = await attempt(gateway, 'translation', articleId, english, buildRequest(english, originals), originals);
  if (first.status === 'passed') return finish(first.swedish, 1);
  if (first.status === 'call-failed' && FINAL_OUTCOMES.has(first.outcome)) {
    return { ok: false, reason: 'call-failed', attempts: 1, callOutcome: first.outcome };
  }

  const second = await attempt(gateway, 'translation-repair', articleId, english, repairRequest(english, first, originals), originals);
  if (second.status === 'passed') return finish(second.swedish, 2);
  if (second.status === 'call-failed') return { ok: false, reason: 'call-failed', attempts: 2, callOutcome: second.outcome };
  return { ok: false, reason: 'check-failed', attempts: 2, ...second.differences };
}
