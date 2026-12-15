/**
 * @module Infrastructure/RenderLib/ArticleTranslation
 * @description The body of a Swedish page from `article.sv.md` (US-0207, U5:
 * BR2.2, BR2.3). The Swedish headings get the anchors of the English ones by
 * position, so the table of contents, the reader guide and links to anchors
 * work on both pages. Texts whose headings do not match are an error that
 * names the file and the place: a half-right page would go unnoticed.
 */

import matter from 'gray-matter';

import { decodeHtmlEntities } from '../html-utils.js';
import { readHeadingLines } from './markdown/markdown-readers.js';
import { renderMarkdownToHtml } from './markdown/pipeline.js';

/** The Swedish article's file name, beside `article.md`. */
export const SWEDISH_ARTICLE_FILE = 'article.sv.md';

/** The sections the page makes itself, in its own language, as `article.md` names them. */
const OWN_SECTIONS = /^(?:Reader Intelligence Guide|Article Sources)/i;

/** The Swedish article does not fit the English one, or lacks a field. */
export class ArticleTranslationError extends Error {
  override name = 'ArticleTranslationError';
}

/** The parts of a Swedish article. */
export interface Translation {
  title: string;
  description: string;
  /** As written in the front matter; undefined when it has none. */
  keywords: string | undefined;
  body: string;
}

/** Splits a Swedish article and checks that it has a title and a description. */
export function readTranslation(markdown: string, file: string): Translation {
  let parsed: { data: Record<string, unknown>; content: string };
  try {
    // With options, gray-matter does not keep the text it failed on for the next call.
    parsed = matter(markdown, {});
  } catch {
    throw new ArticleTranslationError(`${file}: the front matter cannot be read`);
  }
  const { data, content } = parsed;
  const text = (field: string): string => {
    const value = data[field];
    if (typeof value !== 'string' || value.trim() === '') throw new ArticleTranslationError(`${file}: ${field} is missing`);
    return value.trim();
  };
  return {
    title: text('title'),
    description: text('description'),
    keywords: typeof data.keywords === 'string' ? data.keywords : undefined,
    body: content,
  };
}

/** Fails at the first position where two lists of headings differ. */
function assertSameLevels(english: readonly { level: number }[], swedish: readonly { level: number }[], file: string): void {
  for (let index = 0; index < Math.max(english.length, swedish.length); index += 1) {
    const [wanted, found] = [english.at(index)?.level, swedish.at(index)?.level];
    if (wanted === found) continue;
    const place = `${file}: heading ${index + 1}`;
    if (found === undefined) throw new ArticleTranslationError(`${place} of the English article is missing`);
    if (wanted === undefined) throw new ArticleTranslationError(`${place} is not in the English article`);
    throw new ArticleTranslationError(`${place} has level ${found}, and the English one has level ${wanted}`);
  }
}

/**
 * The Swedish body without the two sections the page makes itself. They are
 * found by their place in the English body, since their Swedish names vary.
 */
export function cutOwnSections(englishBody: string, swedishBody: string, file: string): string {
  const english = readHeadingLines(englishBody);
  const swedish = readHeadingLines(swedishBody);
  assertSameLevels(english, swedish, file);
  const lines = swedishBody.split(/\r?\n/);
  for (const [index, { level, text }] of [...english.entries()].reverse()) {
    if (level !== 2 || !OWN_SECTIONS.test(text)) continue;
    const next = swedish.slice(index + 1).find((heading) => heading.level === 2);
    const start = swedish[index].line;
    lines.splice(start, (next?.line ?? lines.length) - start);
  }
  return lines.join('\n');
}

/** One heading of a rendered text. */
export interface HtmlHeading {
  level: number;
  id: string;
  text: string;
}

const HTML_HEADING = /<h([1-6])((?:"[^"]*"|[^">])*)>([\s\S]*?)<\/h\1>/g;

/** The text without tags. Repeated, since removing one tag can leave another. */
function withoutTags(html: string): string {
  let text = html;
  let before: string;
  do {
    before = text;
    text = text.replace(/<(?:"[^"]*"|[^">])*>/g, '');
  } while (text !== before);
  return text;
}

/** The headings of a text that {@link renderMarkdownToHtml} made, in order. */
export function readHtmlHeadings(html: string): HtmlHeading[] {
  return [...html.matchAll(HTML_HEADING)].map(([, level, attributes, content]) => ({
    level: Number(level),
    id: decodeHtmlEntities(/\sid="([^"]*)"/.exec(attributes)?.[1] ?? ''),
    text: decodeHtmlEntities(withoutTags(content)).trim(),
  }));
}

/** A rendered Swedish body. */
export interface TranslatedBody {
  html: string;
  /** The English level 2 headings, by position. */
  englishTitles: string[];
}

/**
 * Renders the Swedish body with the English anchors. `renderedEnglish` is the
 * English body as its own page has it, so the ids are the ones used there.
 */
export async function renderTranslatedBody({ englishBody, renderedEnglish, swedishBody, file }: {
  englishBody: string;
  renderedEnglish: string;
  swedishBody: string;
  file: string;
}): Promise<TranslatedBody> {
  const body = cutOwnSections(englishBody, swedishBody, file);
  const headings = readHtmlHeadings(renderedEnglish);
  const html = await renderMarkdownToHtml(body, { headingIds: headings.map(({ id }) => id) });
  // Again after rendering: a heading written as HTML is not in the first lists.
  assertSameLevels(headings, readHtmlHeadings(html), file);
  return { html, englishTitles: headings.filter(({ level }) => level === 2).map(({ text }) => text) };
}
