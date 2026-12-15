/**
 * @module Infrastructure/RenderLib/ArticlePages
 * @description Makes the pages of one article folder as texts and writes
 * nothing (US-0207, U5: NFR3.6). The site build (`scripts/render-articles.ts`)
 * and the newsroom's publish job both call it, so a page in a pull request is
 * the page the deploy makes.
 *
 * The English page comes from `article.md`. The Swedish one comes from
 * `article.sv.md` alone when the article is from the restarted newsroom, and
 * otherwise from the English text with the localized brief, as before. Some
 * articles of May 2026 have an `article.sv.md` by the old workflow, with an
 * English front matter; their pages must stay as they are.
 */

import fs from 'node:fs';
import path from 'node:path';

import { EVIDENCE_FILE } from '../article-feed/evidence.js';
import type { Language } from '../types/language.js';
import { AGGREGATION_ORDER } from './aggregator/index.js';
import { mergeLocalizedWithEnglish } from './article-merge.js';
import { SWEDISH_ARTICLE_FILE } from './article-translation.js';
import { loadBallotVotes, type VoteLookup } from './article-votes.js';
import { renderArticleHtml } from './article.js';
import { LANGUAGES } from './constants.js';
import { isNewsroomDate } from './newsroom-dates.js';

/** The CIA ballot export that article `votes:` ids resolve against. */
const BALLOT_CSV = 'cia-data/view_riksdagen_committee_ballot_decision_party_summary.csv';

/** Which pages to make. */
export interface ArticlePagesInput {
  /** The folder that holds `analysis/daily/` and `news/`. */
  readonly root: string;
  /** YYYY-MM-DD. */
  readonly date: string;
  /** The article's folder below the date. */
  readonly subfolder: string;
  readonly languages: readonly Language[];
}

/** One finished page. */
export interface ArticlePage {
  readonly language: Language;
  /** Where the page belongs, below the root. */
  readonly path: string;
  readonly html: string;
}

function canonicalPathFor(date: string, subfolder: string, language: Language): string {
  return `news/${date}-${subfolder.replace(/\//g, '-')}-${language}.html`;
}

/**
 * The files a page names in its guide and its sources. Assembled articles
 * and translated briefs are versions of the files here and no sources, and the
 * evidence file belongs to the article feed (US-0210).
 */
function listArtifacts(folder: string, date: string): readonly string[] {
  const files: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const name = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
      if (entry.isDirectory()) {
        if (name !== 'pass1') walk(path.join(dir, entry.name), name);
      } else if (/\.(md|json)$/i.test(entry.name) && !/^(?:article(?:\.[a-z-]+)?|executive-brief_[a-z-]+)\.md$/i.test(entry.name) && name !== EVIDENCE_FILE) {
        files.push(name);
      }
    }
  };
  walk(folder, '');
  // The same rule as in the aggregator: a file outside the order list is no part of the article.
  return isNewsroomDate(date)
    ? files.filter((name) => name.includes('/') || !/\.md$/i.test(name) || AGGREGATION_ORDER.includes(name))
    : files;
}

/** Makes the pages of one article, in the order of `languages`. */
export async function renderArticlePages({ root, date, subfolder, languages }: ArticlePagesInput): Promise<ArticlePage[]> {
  const repoPath = `analysis/daily/${date}/${subfolder}`;
  const folder = path.join(root, repoPath);
  const read = (name: string): string | undefined => {
    const file = path.join(folder, name);
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined;
  };
  const english = read('article.md');
  if (english === undefined) throw new Error(`${repoPath}/article.md does not exist`);

  const translatedMarkdown = isNewsroomDate(date) ? read(SWEDISH_ARTICLE_FILE) : undefined;
  const englishBriefMarkdown = read('executive-brief.md');
  const artifactsUsed = listArtifacts(folder, date);
  const hreflangAlternates = Object.fromEntries(LANGUAGES.map((language) => [language, canonicalPathFor(date, subfolder, language)]));
  // The export is large, and few articles name votes.
  const ballotVotes: VoteLookup | undefined = /^votes:/m.test(english) ? loadBallotVotes(path.join(root, BALLOT_CSV)) : undefined;

  const pages: ArticlePage[] = [];
  for (const language of languages) {
    const canonicalPath = canonicalPathFor(date, subfolder, language);
    const common = { lang: language, canonicalPath, hreflangAlternates, subfolderRepoRelPath: repoPath, artifactsUsed, subfolderSlug: subfolder, ballotVotes };
    let html: string;
    if (language === 'sv' && translatedMarkdown !== undefined) {
      html = await renderArticleHtml({ ...common, markdown: english, translatedMarkdown });
    } else if (language === 'en') {
      html = await renderArticleHtml({ ...common, markdown: english, englishBriefMarkdown });
    } else {
      html = await renderArticleHtml({
        ...common,
        // Sets the front matter's language, so the page and its data for search engines agree.
        markdown: mergeLocalizedWithEnglish({ englishMarkdown: english, localizedMarkdown: '', lang: language }),
        englishBriefMarkdown,
        localizedBriefMarkdown: read(`executive-brief_${language}.md`),
      });
    }
    pages.push({ language, path: canonicalPath, html });
  }
  return pages;
}
