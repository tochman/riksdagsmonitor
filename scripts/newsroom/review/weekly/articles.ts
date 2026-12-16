/**
 * @module scripts/newsroom/review/weekly/articles
 * @description The newsroom's published articles of a week, as they stand in
 * the repository after corrections (US-0209: FR8.2). File names are built
 * from the week's dates and the fixed list of types only.
 */

import fs from 'node:fs';
import path from 'node:path';

import { CHANGES_FILE, parseChanges } from '../../../article-feed/feed.js';
import { isNewsroomDate } from '../../../render-lib/newsroom-dates.js';
import { ARTICLE_FILE, ARTICLE_TYPES } from '../../analyse/outcome.js';
import { splitFrontMatter } from '../../translate/front-matter.js';

/** The part file whose first line is the article's title. */
const BRIEF_FILE = 'executive-brief.md';

/** One article as the weekly reader gets it. */
export interface WeekArticle {
  articleId: string;
  /** The title and the English text. */
  text: string;
}

/** The articles of a week, and the ones that were withdrawn and are not read. */
export interface WeekArticles {
  articles: WeekArticle[];
  withdrawn: string[];
}

function readArticle(folder: string): string {
  const { body } = splitFrontMatter(fs.readFileSync(path.join(folder, ARTICLE_FILE), 'utf8'));
  const brief = path.join(folder, BRIEF_FILE);
  const title = fs.existsSync(brief) ? /^# .+$/m.exec(fs.readFileSync(brief, 'utf8'))?.[0] : undefined;
  return [...(title === undefined ? [] : [title]), body.trim()].join('\n\n');
}

/** The week's articles by date and type; fails when the withdrawals cannot be read. */
export function readWeekArticles(root: string, dates: readonly string[]): WeekArticles {
  const changes = parseChanges(fs.readFileSync(path.join(root, CHANGES_FILE), 'utf8'));
  const found = dates.filter(isNewsroomDate).flatMap((date) => [...ARTICLE_TYPES].sort().map((type) => ({
    articleId: `${date}-${type}`, folder: path.join(root, 'analysis/daily', date, type),
  }))).filter(({ folder }) => fs.existsSync(path.join(folder, ARTICLE_FILE)));
  const isWithdrawn = ({ articleId }: { articleId: string }): boolean => changes[articleId]?.at(-1)?.kind === 'withdrawn';
  return {
    articles: found.filter((article) => !isWithdrawn(article)).map(({ articleId, folder }) => ({ articleId, text: readArticle(folder) })),
    withdrawn: found.filter(isWithdrawn).map(({ articleId }) => articleId),
  };
}
