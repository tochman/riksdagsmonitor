/**
 * @module scripts/newsroom/publish/article
 * @description Prepares one article in the checkout (US-0207, U5: BR1.2 to
 * BR1.4, BR1.6): copies its files, checks that the site build will make the
 * same text from them, makes both pages and checks them. An article that
 * fails is put back as it was and left out, and the others go on. The run
 * folder is not trusted: it came from another job.
 */

import fs from 'node:fs';
import path from 'node:path';

import { EVIDENCE_FILE, parseEvidence } from '../../article-feed/evidence.js';
import { aggregateAnalysis } from '../../render-lib/aggregator/index.js';
import { renderArticlePages } from '../../render-lib/article-pages.js';
import { ArticleTranslationError } from '../../render-lib/article-translation.js';
import { articleFolder } from '../analyse/files.js';
import { ARTICLE_FILE, isPublishedFile, outcomeText } from '../analyse/outcome.js';
import type { Git } from './git.js';
import { checkPages } from './page-check.js';
import { PAGE_LANGUAGES, articlePaths, articleTarget, pagePath } from './paths.js';
import type { LeftOutReason, PublishArticle, ReadyArticle } from './plan.js';

/** Where an article comes from and goes to. */
export interface PrepareOptions {
  runDir: string;
  /** The checkout; a test names a temporary folder. */
  root: string;
  /** The run date. */
  date: string;
  git: Pick<Git, 'putBack'>;
}

/** Why this article is left out; it never ends the job. */
class LeftOut extends Error {
  readonly reason: LeftOutReason;

  constructor(reason: LeftOutReason, detail: string) {
    super(detail);
    this.reason = reason;
  }
}

/** True for an error of the machine, such as a full disk, which says nothing about the article. */
function isSystemError(error: unknown): boolean {
  return error instanceof Error && 'code' in error && typeof error.code === 'string' && /^E[A-Z0-9]+$/.test(error.code);
}

/** Runs the code of the site on the article; what it throws is the article's fault, unless the machine failed. */
async function siteCode<T>(reason: LeftOutReason, step: () => T | Promise<T>): Promise<T> {
  try {
    return await step();
  } catch (error) {
    if (isSystemError(error) || error instanceof LeftOut) throw error;
    // Only this error is written for a reader; another may name a path of the runner.
    const detail = error instanceof ArticleTranslationError ? error.message : `the site's code failed: ${error instanceof Error ? error.name : 'non-error'}`;
    throw new LeftOut(reason, detail);
  }
}

/** The named files in the run folder, each a regular file at its own place and not behind a link. */
function checkedFiles(runDir: string, { documentType, files }: ReadyArticle): { name: string; file: string }[] {
  const folder = articleFolder(runDir, documentType);
  const realFolder = articleFolder(fs.realpathSync(runDir), documentType);
  if (!fs.existsSync(folder) || fs.realpathSync(folder) !== realFolder) throw new LeftOut('files-invalid', 'the article\'s folder is missing or a link');
  return files.map((name) => {
    const file = path.join(folder, name);
    if (!isPublishedFile(name)
      || fs.lstatSync(file, { throwIfNoEntry: false })?.isFile() !== true
      || fs.realpathSync(file) !== path.join(realFolder, name)) {
      throw new LeftOut('files-invalid', `${name} is missing or not a regular file`);
    }
    return { name, file };
  });
}

/** The evidence is published as it is, so it must be there, fit, and be this article's (US-0210: FR3.5). */
function checkEvidence(articleId: string, files: readonly { name: string; file: string }[]): void {
  const file = files.find(({ name }) => name === EVIDENCE_FILE)?.file;
  if (file === undefined) throw new LeftOut('files-invalid', `${EVIDENCE_FILE} is missing`);
  const json = fs.readFileSync(file, 'utf8');
  try {
    parseEvidence(json, articleId);
  } catch (error) {
    throw new LeftOut('files-invalid', error instanceof Error ? error.message : `${EVIDENCE_FILE} cannot be read`);
  }
}

/** Empties the article's places and copies its files. */
function replaceFiles(root: string, date: string, article: ReadyArticle, files: readonly { name: string; file: string }[]): void {
  for (const place of articlePaths(date, article.documentType)) fs.rmSync(path.join(root, place), { recursive: true, force: true });
  for (const { name, file } of files) {
    const target = path.join(root, articleTarget(date, article.documentType), name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(file, target, fs.constants.COPYFILE_EXCL);
  }
}

/** An article's text without the time it was made, which is in its front matter. */
const withoutTime = (text: string): string => text.replace(/^(---\n(?:(?!---\n).*\n)*?)generated_at: .*\n/, '$1');

/** The site build makes article.md again, so its text must come out the same. */
function checkAssembly(root: string, date: string, type: ReadyArticle['documentType']): void {
  const target = articleTarget(date, type);
  const folder = path.join(root, target);
  const { markdown } = aggregateAnalysis({ subfolderAbsPath: folder, subfolderRepoRelPath: target, date, subfolder: type });
  if (withoutTime(markdown) !== withoutTime(fs.readFileSync(path.join(folder, ARTICLE_FILE), 'utf8'))) {
    throw new LeftOut('assembly-differs', `the site build would make another ${ARTICLE_FILE} from these files`);
  }
}

async function makePages(root: string, date: string, type: ReadyArticle['documentType']): Promise<void> {
  const pages = await siteCode('render-failed', () => renderArticlePages({ root, date, subfolder: type, languages: PAGE_LANGUAGES }));
  const [en, sv] = pages.map(({ html }) => html);
  const problems = await siteCode('page-check-failed', () => checkPages({ en, sv }));
  if (problems.length > 0) {
    throw new LeftOut('page-check-failed', `${problems[0]}${problems.length === 1 ? '' : ` (and ${problems.length - 1} more)`}`);
  }
  fs.mkdirSync(path.join(root, 'news'), { recursive: true });
  for (const [index, language] of PAGE_LANGUAGES.entries()) fs.writeFileSync(path.join(root, pagePath(date, type, language)), pages[index].html);
}

/** Prepares an article, or leaves it out with the checkout as it was before. */
export async function prepareArticle(article: ReadyArticle, { runDir, root, date, git }: PrepareOptions): Promise<PublishArticle> {
  const { documentType } = article;
  const existed = articlePaths(date, documentType).some((place) => fs.existsSync(path.join(root, place)));
  try {
    const files = checkedFiles(runDir, article);
    checkEvidence(article.articleId, files);
    replaceFiles(root, date, article, files);
    await siteCode('assembly-differs', () => checkAssembly(root, date, documentType));
    await makePages(root, date, documentType);
    return { ...article, status: 'prepared', replaces: existed ? 'published-article' : 'nothing' };
  } catch (error) {
    if (!(error instanceof LeftOut)) throw error;
    await git.putBack(date, documentType);
    return { ...article, status: 'left-out', replaces: 'nothing', leftOutReason: error.reason, detail: outcomeText(error.message) };
  }
}
