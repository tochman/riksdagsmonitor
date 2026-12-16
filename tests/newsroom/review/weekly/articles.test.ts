/**
 * @module tests/newsroom/review/weekly/articles
 * @description Which articles a week has (US-0209: FR8.1, FR8.2).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readWeekArticles } from '../../../../scripts/newsroom/review/weekly/articles.js';
import { weekDates } from '../../../../scripts/newsroom/review/weekly/week.js';
import { makeRunDir, removeRunDir } from '../../helpers.js';
import { publish, recordChanges } from './site.js';

const DATES = weekDates('2026-W51');

let root: string;

beforeEach(() => {
  root = makeRunDir();
  recordChanges(root, {});
});

afterEach(() => {
  removeRunDir(root);
});

describe('readWeekArticles', () => {
  it('reads the week\'s newsroom articles in date order, with title and text and no front matter', () => {
    publish(root, '2026-12-20', 'motions');
    publish(root, '2026-12-15', 'propositions');
    publish(root, '2026-12-15', 'committeeReports', 'Corrected text.');
    const { articles, withdrawn } = readWeekArticles(root, DATES);
    expect(articles.map(({ articleId }) => articleId)).toEqual(['2026-12-15-committeeReports', '2026-12-15-propositions', '2026-12-20-motions']);
    expect(articles[0].text).toBe('# Title of 2026-12-15 committeeReports\n\n## What Happened\n\nCorrected text.');
    expect(withdrawn).toEqual([]);
  });

  it('leaves out other weeks, articles from before the newsroom, and folders that are no article of it', () => {
    publish(root, '2026-12-14', 'motions');
    publish(root, '2026-12-21', 'motions');
    publish(root, '2026-12-16', 'evening-analysis');
    fs.mkdirSync(path.join(root, 'analysis/daily/2026-12-16/motions'), { recursive: true });
    expect(readWeekArticles(root, DATES)).toEqual({ articles: [], withdrawn: [] });
  });

  it('leaves out an article whose last change is a withdrawal, and names it', () => {
    const gone = publish(root, '2026-12-15', 'motions');
    const corrected = publish(root, '2026-12-16', 'motions');
    recordChanges(root, {
      [gone]: [{ on: '2026-12-16', kind: 'withdrawn', reason: 'Wrong vote.' }],
      [corrected]: [{ on: '2026-12-16', kind: 'corrected', reason: 'A date.' }],
    });
    const { articles, withdrawn } = readWeekArticles(root, DATES);
    expect(articles.map(({ articleId }) => articleId)).toEqual([corrected]);
    expect(withdrawn).toEqual([gone]);
  });

  it('fails when the record of changes cannot be read, because a withdrawn article could slip in', () => {
    publish(root, '2026-12-15', 'motions');
    fs.writeFileSync(path.join(root, 'data/article-changes.json'), 'broken');
    expect(() => readWeekArticles(root, DATES)).toThrow('is not JSON');
  });

  it('reads the repository\'s own articles of the first newsroom week', () => {
    const { articles } = readWeekArticles(process.cwd(), DATES);
    expect(articles.map(({ articleId }) => articleId)).toContain('2026-12-15-interpellations');
  });
});
