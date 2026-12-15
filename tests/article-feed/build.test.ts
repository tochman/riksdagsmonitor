/**
 * @module tests/article-feed/build
 * @description Writing the feed from a site folder, and what stops the site
 * build (US-0210: FR1.1, FR1.4, FR3.5, FR4.2, FR4.3, NFR2, NFR3).
 */

import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { FeedArticle, FeedIndex } from '../../scripts/article-feed/feed.js';
import { buildArticleFeed } from '../../scripts/build-article-feed.js';
import { makeRunDir, removeRunDir } from '../newsroom/helpers.js';
import { DATE, ID, makeEvidence } from './samples.js';

const FOLDER = `analysis/daily/${DATE}/motions`;

let root: string;

const put = (name: string, text: string): void => {
  fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
  fs.writeFileSync(path.join(root, name), text);
};
const putPages = (...files: string[]): void => put('data/news-articles.json', JSON.stringify({
  articles: files.map((file) => ({ slug: 'not used', file, lang: 'en', headline: 'H', description: 'D', datePublished: DATE })),
}));
const putChanges = (changes: unknown): void => put('data/article-changes.json', JSON.stringify(changes));
const build = (): number => buildArticleFeed(root, path.join(root, 'dist'));
const read = <T>(name: string): T => JSON.parse(fs.readFileSync(path.join(root, 'dist/feed/v1', name), 'utf8')) as T;
const article = (id: string): FeedArticle => read<FeedArticle>(`articles/${id}.json`);

beforeEach(() => {
  root = makeRunDir();
  putChanges({});
  putPages(`${ID}-en.html`);
  put(`${FOLDER}/article.md`, `---\ndate: ${DATE}\n---\n## Text\n\nHE1054 asks.\n`);
  put(`${FOLDER}/evidence.json`, JSON.stringify(makeEvidence()));
});

afterEach(() => {
  removeRunDir(root);
});

describe('building the feed', () => {
  it('writes the index and a file per article, and leaves nothing of an earlier build', () => {
    put('dist/feed/v1/articles/old.json', '{}');
    expect(build()).toBe(1);
    expect(fs.readdirSync(path.join(root, 'dist/feed/v1/articles'))).toEqual([`${ID}.json`]);
    expect(article(ID)).toMatchObject({ id: ID, languages: { en: { body: '## Text\n\nHE1054 asks.' }, sv: null }, evidence: { status: 'available' } });
    expect(read<FeedIndex>('index.json').articles.map(({ id, version }) => [id, version])).toEqual([[ID, article(ID).version]]);
  });

  it('gives the same versions when it runs again', () => {
    build();
    const before = read<FeedIndex>('index.json');
    build();
    expect(read<FeedIndex>('index.json')).toEqual(before);
  });

  it('finds the documents of an older article in its folder, also one further down, or else on its page', () => {
    putPages('2026-05-27-election-cycle-next-en.html', '2026-02-10-biodiversity-en.html');
    put('analysis/daily/2026-05-27/election-cycle/next/article.md', 'HD03267');
    put('analysis/daily/2026-05-27/election-cycle/next/pass1/article.md', 'HD03111');
    put('news/2026-02-10-biodiversity-en.html', '<head><meta name="keywords" content="HD03222"></head><body>HD03233</body>');
    build();
    expect(article('2026-05-27-election-cycle-next').documents.map(({ id }) => id)).toEqual(['HD03267']);
    expect(article('2026-02-10-biodiversity').documents.map(({ id }) => id)).toEqual(['HD03233']);
  });

  it('keeps two articles apart when one has a page name without a language', () => {
    putPages('2026-05-04-realtime-pulse-en.html', '2026-05-04-realtime-pulse-sv.html', '2026-05-04-realtime-pulse.html', '2026-05-04-realtime-pulse_sv.html');
    expect(build()).toBe(2);
    expect(article('2026-05-04-realtime-pulse').languages.sv?.pageUrl).toMatch(/pulse-sv\.html$/);
    expect(article('2026-05-04-realtime-pulse-html').languages.sv?.pageUrl).toMatch(/pulse_sv\.html$/);
  });

  it('keeps the file of a withdrawn article whose pages are gone', () => {
    putChanges({ '2026-12-14-motions': [{ on: DATE, kind: 'withdrawn', reason: 'R' }] });
    expect(build()).toBe(2);
    expect(article('2026-12-14-motions')).toMatchObject({ status: 'withdrawn', publishedOn: '2026-12-14' });
  });
});

describe('a broken feed', () => {
  it.each<[string, () => void, string]>([
    ['evidence that does not fit', () => put(`${FOLDER}/evidence.json`, '{}'), `evidence.json of ${ID}`],
    ['evidence of another article', () => put(`${FOLDER}/evidence.json`, JSON.stringify(makeEvidence({ articleId: 'x' }))), `evidence.json of ${ID}`],
    ['a wrong entry in the file of changes', () => putChanges({ [ID]: [{ on: DATE, kind: 'corrected' }] }), 'data/article-changes.json'],
    ['a correction of an article that is not there', () => putChanges({ '2026-12-14-motions': [{ on: DATE, kind: 'corrected', reason: 'R' }] }), 'there is no article 2026-12-14-motions'],
    ['no file of changes', () => fs.rmSync(path.join(root, 'data/article-changes.json')), 'article-changes.json'],
    ['two pages with one id and language', () => putPages(`${ID}-en.html`, `${ID}-en.html`), `${ID}-en.html`],
    ['no article at all', () => putPages(), 'data/news-articles.json'],
    ['a file over 1 MB', () => put(`${FOLDER}/article.md`, `## Text\n\n${'word '.repeat(210_000)}`), `${ID}.json is larger than 1 MB`],
  ])('stops the build: %s', (_name, change, reason) => {
    change();
    expect(build).toThrow(reason);
  });
});
