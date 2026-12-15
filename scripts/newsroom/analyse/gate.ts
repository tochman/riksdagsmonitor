/**
 * @module scripts/newsroom/analyse/gate
 * @description Turns a writer's reply into files and an assembled article,
 * and checks it (US-0207, U4: BR3.1, BR3.3 to BR3.6). The aggregator and the
 * four checks are the existing ones, called as functions. Every check runs,
 * so that the one repair attempt sees all that is wrong.
 */

import path from 'node:path';

import { checkExecutiveBrief, extractExecutiveBriefH1 } from '../../agentic/gate-checks/executive-brief.js';
import { checkH1AcrossDaysUniqueness } from '../../agentic/gate-checks/executive-brief-h1.js';
import { checkNoStubs } from '../../agentic/gate-checks/no-stubs.js';
import type { GateCheckResult } from '../../agentic/gate-shared/types.js';
import { validateAnalysisLanguage } from '../../check-analysis-language.js';
import { aggregateAnalysis } from '../../render-lib/aggregator/index.js';
import { deriveBriefSeoOverrides } from '../../render-lib/article.js';
import { validateArticle } from '../../validators/article/index.js';
import { splitFrontMatter } from '../translate/front-matter.js';
import { MAX_ENGLISH_CHARS } from '../translate/types.js';
import { emptyArticleFolder, nodeFileOps, writeFile, type FileOps } from './files.js';
import {
  ARTICLE_FILE,
  GATE_CHECKS,
  MAX_GATE_FAILURES,
  MAX_MESSAGE_CHARS,
  outcomeText,
  type ArticleType,
  type GateCheck,
  type GateFailure,
  type GateResult,
} from './outcome.js';
import { BRIEF_FILE, readReply, type ArticleParts } from './parts.js';
import { checkText, checkTitle, type References } from './references.js';

/** Characters to remove beyond what is needed, so that the second attempt does not miss by a word. */
const LENGTH_SPARE = 500;

/**
 * Most `<` and backticks in all files together. An article needs almost none,
 * and the existing checks take up to half a minute on tens of thousands.
 */
const MAX_ODD_MARKS = 1_000;

/** How many of the longest files the length failure names. */
const LONGEST_SHOWN = 4;

/** `article.md` as it will be published, with the title and description its page shows. */
export interface AssembledArticle {
  markdown: string;
  title: string;
  description: string;
  /** Words in the writer's own text. */
  words: number;
}

/** One attempt to check. */
export interface GateInput {
  attempt: 1 | 2;
  reply: string;
  parts: ArticleParts;
  /** What the writer was given to refer to. */
  given: References;
  runDir: string;
  runDate: string;
  documentType: ArticleType;
}

/** What a test replaces. */
export interface GateDeps {
  /** Where the published articles are, for the comparison with older titles. */
  repoRoot?: string;
  ops?: FileOps;
  assemble?: typeof aggregateAnalysis;
}

/** What became of one attempt. */
export interface CheckedAttempt {
  result: GateResult;
  /** The files that could be read from the reply. */
  files: ReadonlyMap<string, string>;
  /** Present when the article could be assembled, also when a check failed. */
  article?: AssembledArticle;
}

function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

/** A description cut off in a sentence is of no use to a reader, unless the rest would be too little. */
const MIN_DESCRIPTION_CHARS = 60;

/** Drops a last sentence that the page's limit cut off. */
function wholeSentences(description: string): string {
  if (!description.endsWith('…')) return description;
  const end = [...description.matchAll(/[.!?](?= \p{Lu})/gu)].at(-1)?.index ?? -1;
  return end + 1 >= MIN_DESCRIPTION_CHARS ? description.slice(0, end + 1) : description;
}

/** A file that could not be read or written; it stops the run. */
function isFileError(error: unknown): boolean {
  return error instanceof Error && 'code' in error && 'syscall' in error;
}

/** Collects the failures of all checks. */
class FailureList {
  private readonly all: GateFailure[] = [];

  add(check: GateCheck, message: string): void {
    this.all.push({ check, message: outcomeText(message, MAX_MESSAGE_CHARS) });
  }

  addResults(check: GateCheck, results: readonly GateCheckResult[]): void {
    for (const result of results) if (!result.passed) this.add(check, result.message);
  }

  /** Runs a tool; one that throws is a failure of the article, not of the run (BR3.1). */
  async run<T>(what: string, tool: () => T | Promise<T>): Promise<T | undefined> {
    try {
      return await tool();
    } catch (error) {
      if (isFileError(error)) throw error;
      this.add('assembly', `${what} failed: ${error instanceof Error ? error.message : 'unknown error'}`);
      return undefined;
    }
  }

  /** The first failures, in the order of the checks (BR3.6). */
  result(attempt: 1 | 2): GateResult {
    const ordered = GATE_CHECKS.flatMap((check) => this.all.filter((failure) => failure.check === check));
    return {
      attempt,
      passed: ordered.length === 0,
      failures: ordered.slice(0, MAX_GATE_FAILURES),
      leftOut: Math.max(0, ordered.length - MAX_GATE_FAILURES),
    };
  }
}

/** Tells the writer how much to remove, and from where (BR3.3). */
function lengthMessage(length: number, files: ReadonlyMap<string, string>): string {
  const longest = [...files].sort(([, a], [, b]) => b.length - a.length).slice(0, LONGEST_SHOWN)
    .map(([name, text]) => `${name} (${text.length})`);
  return `the assembled article has ${length} characters, and at most ${MAX_ENGLISH_CHARS} are allowed: `
    + `remove at least ${length - MAX_ENGLISH_CHARS + LENGTH_SPARE} characters, from the longest files first, and leave out no file. `
    + `Longest: ${longest.join(', ')}`;
}

/** Writes the reply's files, assembles the article and runs every check on it. */
export async function checkAttempt(input: GateInput, deps: GateDeps = {}): Promise<CheckedAttempt> {
  const { attempt, parts, given, runDir, runDate, documentType } = input;
  const { repoRoot = process.cwd(), ops = nodeFileOps, assemble = aggregateAnalysis } = deps;
  const failures = new FailureList();
  const folder = emptyArticleFolder(runDir, documentType, ops);

  const { files, failures: replyFailures, complete } = readReply(input.reply, parts);
  for (const message of replyFailures) failures.add('reply', message);
  const brief = files.get(BRIEF_FILE);
  if (brief !== undefined) for (const message of checkTitle(brief)) failures.add('reply', message);
  for (const [name, text] of files) for (const message of checkText(name, text, given)) failures.add('reply', message);
  const oddMarks = [...files.values()].reduce((sum, text) => sum + text.split(/[<`]/).length - 1, 0);
  if (oddMarks > MAX_ODD_MARKS) failures.add('reply', `the files hold ${oddMarks} "<" and backtick characters, and were not checked further`);
  if (!complete || brief === undefined || oddMarks > MAX_ODD_MARKS) return { result: failures.result(attempt), files };

  for (const [name, text] of files) writeFile(path.join(folder, name), text, ops);
  const publishedPath = `analysis/daily/${runDate}/${documentType}`;
  const assembled = await failures.run('assembling', () => (
    assemble({ subfolderAbsPath: folder, subfolderRepoRelPath: publishedPath, date: runDate, subfolder: documentType })
  ));

  let article: AssembledArticle | undefined;
  if (assembled !== undefined) {
    const { markdown } = assembled;
    writeFile(path.join(folder, ARTICLE_FILE), markdown, ops);
    const { body } = splitFrontMatter(markdown);
    if (body.length > MAX_ENGLISH_CHARS) failures.add('length', lengthMessage(body.length, files));
    const seo = await failures.run('reading the title', () => (
      deriveBriefSeoOverrides({ lang: 'en', englishBriefMarkdown: brief, subfolderSlug: documentType })
    ));
    const { title = '', description = '' } = seo ?? {};
    if (seo !== undefined && title === '') failures.add('executive-brief', `${BRIEF_FILE}: the page would have no title`);
    if (seo !== undefined && description === '') failures.add('executive-brief', `${BRIEF_FILE}: the page would have no description, which is read from the text under ## BLUF`);
    article = { markdown, title, description: wholeSentences(description), words: [...files.values()].reduce((sum, text) => sum + countWords(text), 0) };
    const violations = await failures.run('the article check', () => validateArticle(path.join(folder, ARTICLE_FILE)));
    for (const { message } of violations ?? []) failures.add('validate-article', message);
  }

  failures.addResults('no-stubs', await failures.run('the placeholder check', () => checkNoStubs(folder)) ?? []);
  failures.addResults('executive-brief', await failures.run('the brief check', () => checkExecutiveBrief(folder)) ?? []);
  const title = extractExecutiveBriefH1(brief);
  if (title !== null) {
    // The check above finds older titles through its folder's path, which a run folder does not have.
    const results: GateCheckResult[] = [];
    checkH1AcrossDaysUniqueness(title, path.join(repoRoot, publishedPath), documentType, results);
    failures.addResults('executive-brief', results);
  }
  for (const { filepath, density } of await failures.run('the language check', () => validateAnalysisLanguage(folder)) ?? []) {
    const name = path.relative(folder, filepath).split(path.sep).join('/');
    failures.add('english-only', `${name}: ${Math.round(density * 100)} % of the words are common Swedish ones; the article must be in English`);
  }
  return { result: failures.result(attempt), files, ...(article === undefined ? {} : { article }) };
}
