/**
 * @module tests/article-feed/evidence
 * @description The evidence file of an article: what is accepted, and that it
 * changes nothing in the article beside it (US-0210: FR3.2, FR3.4, FR3.5).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EVIDENCE_FILE, parseEvidence } from '../../scripts/article-feed/evidence.js';
import { aggregateAnalysis } from '../../scripts/render-lib/aggregator/index.js';
import { renderArticlePages } from '../../scripts/render-lib/article-pages.js';
import { makeRunDir, removeRunDir } from '../newsroom/helpers.js';
import { DATE, ID, makeEvidence } from './samples.js';

describe('reading an evidence file', () => {
  it('accepts a correct one, with and without corrections', () => {
    const evidence = makeEvidence();
    expect(parseEvidence(JSON.stringify(evidence), ID)).toEqual(evidence);
    const { corrections: _corrections, ...plain } = evidence;
    expect(parseEvidence(JSON.stringify(plain), ID)).toEqual(plain);
  });

  it.each<[string, (text: string) => string, string]>([
    ['no JSON', () => '{', 'is not JSON'],
    ['an unknown field', (text) => text.replace('"articleId"', '"token":"x","articleId"'), 'has an unknown field'],
    ['an unknown field far down', (text) => text.replace('"statement"', '"note":"x","statement"'), 'specialists[0].findings[0] has an unknown field'],
    ['a missing field', (text) => text.replace(/"openQuestions":\[[^\]]*\]/, '"openQuestions":null'), 'specialists[0].openQuestions is not a list'],
    ['a day that does not exist', (text) => text.replace('"end":"2026-12-14"', '"end":"2026-02-30"'), 'covers.end is not a day'],
    ['a period that ends before it starts', (text) => text.replace('"end":"2026-12-14"', '"end":"2026-12-01"'), 'covers ends before it starts'],
    ['an address that is not http(s)', (text) => text.replace('https://data', 'javascript:data'), 'documents[0].url is not a web address'],
    ['an unknown confidence', (text) => text.replace('"medium"', '"certain"'), 'specialists[0].findings[0].confidence is not high, medium or low'],
    ['another article', (text) => text.replace(ID, `${DATE}-propositions`), 'belongs to another article'],
    ['a correction of a statement that is not there', (text) => text.replace(/("corrections":\[\{"role":"documents","statement":")/, '$1Not '), 'corrections[0].statement is not a statement of documents'],
    ['a correction without a reason', (text) => text.replace('The sum was wrong.', ' '), 'corrections[0].reason is not a text'],
  ])('refuses %s', (_name, change, reason) => {
    const text = JSON.stringify(makeEvidence());
    expect(change(text)).not.toBe(text);
    expect(() => parseEvidence(change(text), ID)).toThrow(reason);
    expect(() => parseEvidence(change(text), ID)).toThrow(`${EVIDENCE_FILE} of ${ID}`);
  });
});

describe('an evidence file beside an article', () => {
  let root: string;

  beforeEach(() => {
    root = makeRunDir();
  });
  afterEach(() => {
    removeRunDir(root);
  });

  const folderOf = (date: string): string => path.join(root, 'analysis/daily', date, 'motions');
  const put = (date: string, name: string, text: string): void => {
    fs.mkdirSync(path.dirname(path.join(folderOf(date), name)), { recursive: true });
    fs.writeFileSync(path.join(folderOf(date), name), text);
  };
  /** The article and its pages as the site build makes them. */
  async function build(date: string): Promise<{ markdown: string; used: readonly string[]; pages: string[] }> {
    const { markdown, artifactsUsed } = aggregateAnalysis({
      subfolderAbsPath: folderOf(date), subfolderRepoRelPath: `analysis/daily/${date}/motions`, date, subfolder: 'motions', generated_at: '2026-12-15T05:30:00.000Z',
    });
    put(date, 'article.md', markdown);
    const pages = await renderArticlePages({ root, date, subfolder: 'motions', languages: ['en', 'sv'] });
    return { markdown, used: artifactsUsed, pages: pages.map(({ html }) => html.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, '')) };
  }

  it.each(['2026-05-29', DATE])('changes neither the text, the pages nor the sources (%s)', async (date) => {
    put(date, 'executive-brief.md', '# Riksdag backs more money for rail\n\n## BLUF\n\nOne line.\n');
    put(date, 'economic-data.json', '{}');
    put(date, 'documents/evidence.json', '{}');
    const before = await build(date);
    put(date, EVIDENCE_FILE, JSON.stringify(makeEvidence()));
    expect(await build(date)).toEqual(before);
    // Any other data file is named as before.
    expect(before.used).toEqual(expect.arrayContaining(['economic-data.json', 'documents/evidence.json']));
    expect(before.pages[0]).toContain('economic-data.json');
  });
});
