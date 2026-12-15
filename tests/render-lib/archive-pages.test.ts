/**
 * @module tests/render-lib/archive-pages
 * @description Archived pages come out as before U5 (US-0207, U5: NFR7.3).
 * The reference pages were made with the render code as it was, from the
 * archived articles of 2026-05-29, with every time stamp replaced by one.
 */

import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { renderArticlePages } from '../../scripts/render-lib/article-pages.js';

const ROOT = process.cwd();
const DATE = '2026-05-29';
const STAMP = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/g;

describe('an archived article', () => {
  it.each(['propositions', 'interpellations', 'week-ahead'])('keeps its pages: %s', async (subfolder) => {
    const pages = await renderArticlePages({ root: ROOT, date: DATE, subfolder, languages: ['en', 'sv'] });
    expect(pages).toHaveLength(2);
    for (const { language, html } of pages) {
      const file = path.join(ROOT, 'tests/fixtures/newsroom/archive-pages', `${DATE}-${subfolder}-${language}.html.gz`);
      const reference = gunzipSync(fs.readFileSync(file)).toString('utf8');
      // Compared as one value first: a difference in a page this long is unreadable as a whole.
      const now = html.replace(STAMP, `${DATE}T00:00:00.000Z`);
      const line = now.split('\n').findIndex((text, index) => text !== reference.split('\n')[index]);
      expect([language, line === -1 ? 'same' : now.split('\n')[line].slice(0, 200)]).toEqual([language, 'same']);
      expect(now.length).toBe(reference.length);
    }
  });
});
