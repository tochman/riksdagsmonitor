/**
 * @module scripts/newsroom/analyse/files
 * @description Every path and write of analyse (US-0207, U4: BR3.2, NFR3.5,
 * NFR4.2, NFR4.3). Paths are built from fixed lists only. A file error is
 * thrown on: it stops the run, since it says nothing about an article.
 */

import fs from 'node:fs';
import path from 'node:path';

import { EVIDENCE_FILE } from '../../article-feed/evidence.js';
import { REVIEWERS, type Reviewer } from '../review/outcome.js';
import { SWEDISH_ARTICLE_FILE } from '../translate/types.js';
import { ARTICLE_FILE, ARTICLE_TYPES, ROLE_IDS, type ArticleType, type RoleId } from './outcome.js';

/** The file operations of analyse; tests pass failing ones. */
export type FileOps = Pick<typeof fs, 'mkdirSync' | 'writeFileSync' | 'rmSync' | 'realpathSync' | 'readdirSync' | 'statSync'>;

export const nodeFileOps: FileOps = fs;

/** The article folder is outside the run folder, or does not hold what is to be published. */
export class ArticleFolderError extends Error {
  override name = 'ArticleFolderError';
}

function checkType(documentType: ArticleType): ArticleType {
  if (!ARTICLE_TYPES.includes(documentType)) throw new ArticleFolderError('unknown article type');
  return documentType;
}

/** The folder of one article, relative to the run folder, as the outcome names it. */
export function articleFolderName(documentType: ArticleType): string {
  return `articles/${checkType(documentType)}`;
}

/** The folder of one article. */
export function articleFolder(runDir: string, documentType: ArticleType): string {
  return path.join(runDir, articleFolderName(documentType));
}

/** Where a role's handoff is kept for debugging; nothing reads it. */
export function handoffFile(runDir: string, documentType: ArticleType, roleId: RoleId): string {
  if (!ROLE_IDS.includes(roleId)) throw new ArticleFolderError('unknown role');
  return path.join(runDir, 'handoffs', checkType(documentType), `${roleId}.json`);
}

/** Where a reviewer's whole report is kept with the run, outside the article's folder, so that it is never published. */
export function reviewFile(runDir: string, documentType: ArticleType, reviewer: Reviewer): string {
  if (!REVIEWERS.includes(reviewer)) throw new ArticleFolderError('unknown reviewer');
  return path.join(runDir, 'reviews', checkType(documentType), `${reviewer}.json`);
}

/** Where the writer's answers to the reviews are kept with the run, with every change it asked for; never published. */
export function correctionFile(runDir: string, documentType: ArticleType): string {
  return path.join(runDir, 'reviews', checkType(documentType), 'correction.json');
}

/** Writes a text file and makes its folder. */
export function writeFile(file: string, text: string, ops: FileOps = nodeFileOps): void {
  ops.mkdirSync(path.dirname(file), { recursive: true });
  ops.writeFileSync(file, text);
}

/** Empties the article's folder, so that no file of an earlier attempt is left; returns the folder. */
export function emptyArticleFolder(runDir: string, documentType: ArticleType, ops: FileOps = nodeFileOps): string {
  const folder = articleFolder(runDir, documentType);
  const parent = path.dirname(folder);
  ops.mkdirSync(parent, { recursive: true });
  // A link in the path would let the removal below reach outside the run folder.
  if (ops.realpathSync(parent) !== path.join(ops.realpathSync(runDir), path.basename(parent))) {
    throw new ArticleFolderError('the article folder is outside the run folder');
  }
  ops.rmSync(folder, { recursive: true, force: true });
  ops.mkdirSync(folder);
  return folder;
}

/** The files to publish: the parts, the two articles and their evidence, each there and not empty, and nothing else. */
export function listPublished(folder: string, parts: readonly string[], ops: FileOps = nodeFileOps): string[] {
  const expected = [...parts, ARTICLE_FILE, SWEDISH_ARTICLE_FILE, EVIDENCE_FILE];
  const found = ops.readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
  const extra = found.find((name) => !expected.includes(name));
  if (extra !== undefined) throw new ArticleFolderError(`article folder: ${extra} does not belong there`);
  for (const name of expected) {
    if (!found.includes(name)) throw new ArticleFolderError(`article folder: ${name} is missing`);
    if (ops.statSync(path.join(folder, name)).size === 0) throw new ArticleFolderError(`article folder: ${name} is empty`);
  }
  return expected;
}
