/**
 * @module tests/newsroom/publish/paths
 * @description Every path, the branch, and which paths may change (US-0207,
 * U5: BR3.3, NFR4.7).
 */

import { describe, expect, it } from 'vitest';

import { ARTICLE_TYPES } from '../../../scripts/newsroom/analyse/outcome.js';
import { articlePaths, articleTarget, branchName, isAllowedPath, pagePath } from '../../../scripts/newsroom/publish/paths.js';
import { DATE } from './outcomes.js';

describe('paths', () => {
  it.each(ARTICLE_TYPES)('are the folder and both pages for %s', (type) => {
    expect(articleTarget(DATE, type)).toBe(`analysis/daily/${DATE}/${type}`);
    expect(pagePath(DATE, type, 'sv')).toBe(`news/${DATE}-${type}-sv.html`);
    expect(articlePaths(DATE, type)).toEqual([`analysis/daily/${DATE}/${type}`, `news/${DATE}-${type}-en.html`, `news/${DATE}-${type}-sv.html`]);
  });

  it('has one branch for each date', () => {
    expect(branchName(DATE)).toBe('newsroom/2026-12-15');
  });

  it.each(['../..', '2026-02-30', '-f'])('is never built from the date %s', (date) => {
    expect(() => articleTarget(date, 'motions')).toThrow('run date');
    expect(() => pagePath(date, 'motions', 'en')).toThrow('run date');
    expect(() => branchName(date)).toThrow('run date');
  });
});

describe('isAllowedPath', () => {
  it.each([
    'analysis/daily/2026-12-15/motions/article.md',
    'analysis/daily/2026-12-15/propositions/documents/HD03101-analysis.md',
    'news/2026-12-15-motions-en.html',
    'news/2026-12-15-election-cycle-sv.html',
  ])('allows %s', (file) => {
    expect(isAllowedPath(DATE, file)).toBe(true);
  });

  it.each([
    'news/index.html',
    'news/2026-12-15-motions-de.html',
    'news/2026-12-14-motions-en.html',
    'analysis/daily/2026-12-14/motions/article.md',
    'analysis/daily/2026-12-15/motions',
    'analysis/daily/2026-12-15/realtime-1200/article.md',
    'analysis/daily/2026-12-15/motions/../../../../.github/workflows/newsroom.yml',
    '/analysis/daily/2026-12-15/motions/article.md',
    '.github/workflows/newsroom.yml',
    '',
  ])('does not allow %s', (file) => {
    expect(isAllowedPath(DATE, file)).toBe(false);
  });
});
