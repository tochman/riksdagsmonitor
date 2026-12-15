/**
 * @module scripts/validate-article-translations
 * @description Checks the Swedish article in one or more run folders against
 * the English one beside it (US-0508, U3: BR3.1, NFR7.3), with the same check
 * the translator uses. It never loads the Claude client.
 *
 *   npx tsx scripts/validate-article-translations.ts <run folder> [<run folder> ...]
 *
 * Exit codes: 0 when every translation passes, 1 when one fails or has no
 * `article.md`, 2 on wrong use or a folder that does not exist. A folder
 * without `article.sv.md` is named and does not fail. Every line starts with
 * a fixed word, so a text from an article can never start a line and be read
 * as a GitHub Actions command (security-design §2).
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { safeConsole } from './newsroom/run-log/redact.js';
import { checkTranslation } from './newsroom/translate/check.js';
import { readTitleFields, splitFrontMatter } from './newsroom/translate/front-matter.js';
import {
  SWEDISH_ARTICLE_FILE,
  makeMismatch,
  mismatchLines,
  oneLine,
  type CheckedTexts,
  type Mismatch,
} from './newsroom/translate/types.js';

const ENGLISH_ARTICLE_FILE = 'article.md';
const USAGE = 'Usage: npx tsx scripts/validate-article-translations.ts <run folder> [<run folder> ...]';

const FIELDS = ['title', 'description'] as const;

/** Reads one article; front matter that cannot be read is a mismatch, and its body is still checked. */
function readArticle(folder: string, name: string): { texts: CheckedTexts; problems: Mismatch[] } {
  const { frontMatter, body } = splitFrontMatter(fs.readFileSync(path.join(folder, name), 'utf8'));
  try {
    return { texts: { ...readTitleFields(frontMatter), body }, problems: [] };
  } catch {
    return { texts: { body }, problems: [makeMismatch('format', 'different', `front matter of ${name} is not valid YAML`)] };
  }
}

interface FolderReport {
  passed: boolean;
  /** The lines under the folder's own line. */
  details: string[];
}

/** Compares the two articles of a folder that has a Swedish one. */
function checkFolder(folder: string): FolderReport {
  if (!fs.existsSync(path.join(folder, ENGLISH_ARTICLE_FILE))) {
    return { passed: false, details: mismatchLines({ mismatches: [makeMismatch('format', 'missing', ENGLISH_ARTICLE_FILE)], leftOut: 0 }) };
  }
  const english = readArticle(folder, ENGLISH_ARTICLE_FILE);
  const swedish = readArticle(folder, SWEDISH_ARTICLE_FILE);
  const problems = [...english.problems, ...swedish.problems];
  if (swedish.problems.length === 0) {
    const missing = FIELDS.filter((field) => swedish.texts[field] === undefined);
    problems.push(...missing.map((field) => makeMismatch('format', 'missing', `${field} in ${SWEDISH_ARTICLE_FILE}`)));
  }
  const result = checkTranslation(english.texts, swedish.texts);
  const details = [...mismatchLines({ mismatches: problems, leftOut: 0 }), ...mismatchLines(result)];
  const absent = FIELDS.filter((field) => english.texts[field] === undefined);
  if (absent.length > 0) {
    const compared = absent.length === FIELDS.length ? 'only the bodies were compared' : 'it was not compared';
    details.push(`note: ${ENGLISH_ARTICLE_FILE} has no ${absent.join(' and ')}, so ${compared}`);
  }
  return { passed: result.passed && problems.length === 0, details };
}

function counted(number: number, noun: string): string {
  return `${number} ${noun}${number === 1 ? '' : 's'}`;
}

/** Runs the check on the folders in `args`, prints the report and returns the exit code. */
export function main(args: readonly string[], print: (line: string) => void): 0 | 1 | 2 {
  if (args.length === 0 || args.some((arg) => arg.startsWith('-'))) {
    print(USAGE);
    return 2;
  }
  const show = (folder: string): string => oneLine(folder, 1_000);
  const absent = args.filter((folder) => fs.statSync(folder, { throwIfNoEntry: false })?.isDirectory() !== true);
  if (absent.length > 0) {
    for (const folder of absent) print(`ERROR ${show(folder)}: no such folder`);
    return 2;
  }

  let checked = 0;
  let failed = 0;
  for (const folder of args) {
    if (!fs.existsSync(path.join(folder, SWEDISH_ARTICLE_FILE))) {
      print(`SKIP ${show(folder)}: not translated`);
      continue;
    }
    checked += 1;
    const { passed, details } = checkFolder(folder);
    if (!passed) failed += 1;
    print(`${passed ? 'OK' : 'FAIL'} ${show(folder)}`);
    for (const detail of details) print(`  ${detail}`);
  }
  print(`Checked ${counted(checked, 'translation')}: ${failed} failed, ${counted(args.length - checked, 'folder')} not translated.`);
  return failed === 0 ? 0 : 1;
}

function isDirectExecution(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.url === pathToFileURL(path.resolve(entry)).href;
}

if (isDirectExecution()) process.exitCode = main(process.argv.slice(2), (line) => safeConsole.info(line));
