/**
 * @module scripts/newsroom/publish/paths
 * @description Every path the publish job changes, and its branch (US-0207,
 * U5: BR3.3, NFR4.7). They are built here from a checked date and a type of
 * the fixed list, and from nothing else, so no text from a run can name a
 * place in the repository.
 */

import { ARTICLE_TYPES, type ArticleType } from '../analyse/outcome.js';
import { readRunDate } from './plan.js';

/** The languages of an article's pages. */
export const PAGE_LANGUAGES = ['en', 'sv'] as const;
export type PageLanguage = (typeof PAGE_LANGUAGES)[number];

/** The article's folder in the repository. */
export function articleTarget(date: string, type: ArticleType): string {
  return `analysis/daily/${readRunDate(date)}/${type}`;
}

/** One of the article's two pages. */
export function pagePath(date: string, type: ArticleType, language: PageLanguage): string {
  return `news/${readRunDate(date)}-${type}-${language}.html`;
}

/** All that belongs to an article: its folder and its two pages. */
export function articlePaths(date: string, type: ArticleType): [folder: string, english: string, swedish: string] {
  return [articleTarget(date, type), pagePath(date, type, 'en'), pagePath(date, type, 'sv')];
}

/** The branch of the date's pull request. */
export function branchName(date: string): string {
  return `newsroom/${readRunDate(date)}`;
}

/** The type of article a file belongs to, or undefined for a file that is no part of one. */
export function articleTypeOf(date: string, file: string): ArticleType | undefined {
  if (file.split('/').includes('..')) return undefined;
  return ARTICLE_TYPES.find((type) => {
    const [folder, ...pages] = articlePaths(date, type);
    return file.startsWith(`${folder}/`) || pages.includes(file);
  });
}

/** True for a file the pull request may change. */
export function isAllowedPath(date: string, file: string): boolean {
  return articleTypeOf(date, file) !== undefined;
}
