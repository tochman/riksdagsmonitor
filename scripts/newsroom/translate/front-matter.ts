/**
 * @module scripts/newsroom/translate/front-matter
 * @description Splits off an article's front matter before the call, so it is
 * never sent to Claude, and writes it back for the Swedish article with
 * `language: sv` and the Swedish title and description (BR1.3, NFR5.1). The
 * other lines are kept as they are, without a round trip through a YAML
 * writer.
 */

import { load } from 'js-yaml';

import type { ArticleTexts } from './types.js';

/** An article in two parts; `frontMatter` is the text between its `---` lines. */
export interface SplitArticle {
  frontMatter: string | undefined;
  body: string;
}

const DELIMITER = /^---[ \t]*$/;
const KEY_LINE = /^[A-Za-z_][\w-]*[ \t]*:/;
/** The fields the Swedish article sets itself. */
const OWN_KEY = /^(language|title|description)[ \t]*:/;

/**
 * Splits off a leading front matter block. A block counts only when its first
 * line of text is a `key:` line, so text between two thematic breaks stays in
 * the body, where it is translated and checked.
 */
export function splitFrontMatter(markdown: string): SplitArticle {
  const lines = markdown.split(/\r?\n/);
  const end = DELIMITER.test(lines[0]) ? lines.findIndex((line, index) => index > 0 && DELIMITER.test(line)) : -1;
  const block = lines.slice(1, Math.max(1, end));
  if (!KEY_LINE.test(block.find((line) => line.trim() !== '') ?? '')) return { frontMatter: undefined, body: markdown };
  return { frontMatter: block.join('\n'), body: lines.slice(end + 1).join('\n') };
}

/** A YAML double-quoted scalar: JSON's escapes, plus the characters YAML does not accept raw. */
function yamlString(value: string): string {
  return JSON.stringify(value).replace(
    /[\p{Cc}\p{Zl}\p{Zp}]|[^\P{Cf}\u{10000}-\u{10ffff}]/gu,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}

/** Drops the lines of a value that go on after its key line: indented lines and the blank lines among them. */
function skipValue(lines: readonly string[], keyLine: number): number {
  let next = keyLine + 1;
  for (let index = next; index < lines.length; index += 1) {
    if (/^[ \t]+\S/.test(lines[index])) next = index + 1;
    else if (lines[index].trim() !== '') break;
  }
  return next;
}

/** The English front matter with the Swedish language, title and description. */
function swedishFrontMatter(frontMatter: string | undefined, { title, description }: ArticleTexts): string {
  const lines = frontMatter === undefined ? [] : frontMatter.split('\n');
  const kept: string[] = [];
  let languageWritten = false;
  for (let index = 0; index < lines.length;) {
    const key = OWN_KEY.exec(lines[index])?.[1];
    if (key === undefined) {
      kept.push(lines[index]);
      index += 1;
      continue;
    }
    if (key === 'language' && !languageWritten) {
      kept.push('language: sv');
      languageWritten = true;
    }
    index = skipValue(lines, index);
  }
  if (!languageWritten) kept.push('language: sv');
  return [...kept, `title: ${yamlString(title)}`, `description: ${yamlString(description)}`].join('\n');
}

/** The whole content of `article.sv.md`. */
export function swedishDocument(frontMatter: string | undefined, swedish: ArticleTexts): string {
  return `---\n${swedishFrontMatter(frontMatter, swedish)}\n---\n\n${swedish.body}\n`;
}

/**
 * The title and description in a front matter block; a field that is missing,
 * empty or not a text is left out. Throws when the block is not valid YAML.
 */
export function readTitleFields(frontMatter: string | undefined): Partial<Pick<ArticleTexts, 'title' | 'description'>> {
  const data: unknown = frontMatter === undefined ? undefined : load(frontMatter);
  if (typeof data !== 'object' || data === null) return {};
  const entries = Object.entries(data).filter(([key, value]) => (
    (key === 'title' || key === 'description') && typeof value === 'string' && value !== ''
  ));
  return Object.fromEntries(entries);
}
