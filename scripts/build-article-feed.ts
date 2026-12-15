/**
 * @module scripts/build-article-feed
 * @description Writes the article feed into the built site (US-0210), last in
 * `postbuild` as `npx tsx scripts/build-article-feed.ts [<site folder>]`. It
 * reads the list of pages, the article folders and the file of corrections.
 * Anything wrong in them fails the build, so a broken feed is never deployed.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { EVIDENCE_FILE, parseEvidence } from './article-feed/evidence.js';
import { CHANGES_FILE, FEED_PATH, feedArticle, feedIndex, parseChanges, readPage, type ArticleSource, type PageRecord } from './article-feed/feed.js';
import { SWEDISH_ARTICLE_FILE } from './render-lib/article-translation.js';

const PAGES_FILE = 'data/news-articles.json';

/** A reader may refuse a larger file. */
const MAX_FILE_BYTES = 1_000_000;

const readIfThere = (file: string): string | undefined => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined);

/** The pages of each article; fails when there are none, or two for one language. */
function readPages(root: string): Map<string, PageRecord[]> {
  const { articles = [] } = JSON.parse(fs.readFileSync(path.join(root, PAGES_FILE), 'utf8')) as { articles?: PageRecord[] };
  if (articles.length === 0) throw new Error(`${PAGES_FILE} lists no articles`);
  const seen = new Set<string>();
  for (const page of articles) {
    const { id, language } = readPage(page);
    if (seen.has(`${id} ${language}`)) throw new Error(`${PAGES_FILE}: ${page.file} is not the only page of ${id} in its language`);
    seen.add(`${id} ${language}`);
  }
  return Map.groupBy(articles, (page) => readPage(page).id);
}

/** The article folders by article id, named as the renderer names the pages: `<date>/<a>/<b>` gives `<date>-<a>-<b>`. */
function readFolders(root: string): Map<string, string> {
  const daily = path.join(root, 'analysis/daily');
  if (!fs.existsSync(daily)) return new Map();
  const files = fs.readdirSync(daily, { recursive: true, encoding: 'utf8' }).filter((name) => path.basename(name) === 'article.md');
  return new Map(files.map(path.dirname).map((name) => [name.split(path.sep).join('-'), path.join(daily, name)]));
}

/** A page without its head, whose keywords hold ids that were cut off. */
const pageText = (html: string): string => html.slice(Math.max(html.indexOf('<body'), 0));

function readSource(root: string, id: string, folder: string | undefined, pages: readonly PageRecord[]): ArticleSource {
  if (folder === undefined) return { pages: pages.map(({ file }) => pageText(readIfThere(path.join(root, 'news', file)) ?? '')).join('\n') };
  const evidence = readIfThere(path.join(folder, EVIDENCE_FILE));
  return {
    english: readIfThere(path.join(folder, 'article.md')),
    swedish: readIfThere(path.join(folder, SWEDISH_ARTICLE_FILE)),
    ...(evidence === undefined ? {} : { evidence: parseEvidence(evidence, id) }),
  };
}

/** Writes the feed below `out` and returns the number of articles in it. */
export function buildArticleFeed(root: string, out: string): number {
  const pages = readPages(root);
  const folders = readFolders(root);
  const changes = parseChanges(fs.readFileSync(path.join(root, CHANGES_FILE), 'utf8'));
  for (const [id, list] of Object.entries(changes)) {
    if (!pages.has(id) && list.at(-1)?.kind !== 'withdrawn') throw new Error(`${CHANGES_FILE}: there is no article ${id}`);
  }

  const ids = new Set([...pages.keys(), ...Object.keys(changes)]);
  const articles = [...ids].map((id) => {
    const own = pages.get(id) ?? [];
    return feedArticle(id, own, readSource(root, id, folders.get(id), own), changes[id] ?? []);
  });

  const target = path.join(out, FEED_PATH);
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(path.join(target, 'articles'), { recursive: true });
  for (const article of articles) {
    const json = `${JSON.stringify(article)}\n`;
    if (Buffer.byteLength(json) > MAX_FILE_BYTES) throw new Error(`${article.id}.json is larger than 1 MB`);
    fs.writeFileSync(path.join(target, 'articles', `${article.id}.json`), json);
  }
  fs.writeFileSync(path.join(target, 'index.json'), `${JSON.stringify(feedIndex(articles))}\n`);
  return articles.length;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2] ?? 'dist';
  console.log(`Article feed: ${buildArticleFeed(process.cwd(), path.resolve(out))} articles in ${out}/${FEED_PATH}`);
}
