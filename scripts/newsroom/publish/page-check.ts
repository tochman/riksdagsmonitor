/**
 * @module scripts/newsroom/publish/page-check
 * @description Checks an article's finished pages before they go into a pull
 * request (US-0207, U5: BR2.4, NFR4.12). GitHub starts no other checks on a
 * pull request that its built-in token opened, so this stands in for them.
 * The page is read without running or loading anything, since its text was
 * written by a model.
 */

import fs from 'node:fs';
import path from 'node:path';

import { Window, type Document, type Element } from 'happy-dom';
import htmlhint from 'htmlhint';

import { ROOT_DIR } from '../../render-lib/constants.js';
import { PAGE_LANGUAGES, type PageLanguage } from './paths.js';

/** The parts that hold the article's text. The page's body element has the second class too, and it holds the site's own scripts. */
const ARTICLE_TEXT = 'article .rm-article-body';
const ARTICLE_PARTS = `article .rm-article-header, ${ARTICLE_TEXT}`;

const ACTIVE_ELEMENTS = 'script, iframe, object, embed, form, style';

/** Attributes that a browser takes as an address. */
const ADDRESS_ATTRIBUTES: ReadonlySet<string> = new Set(['href', 'xlink:href', 'src', 'srcset', 'action', 'formaction', 'poster', 'cite', 'data', 'background', 'ping']);

const ALLOWED_SCHEMES: ReadonlySet<string> = new Set(['http', 'https', 'mailto']);

/** Reads a page in a window that runs no script and loads no file, frame or style. */
function withDocument<T>(html: string, read: (document: Document) => T): T {
  const window = new Window({
    settings: {
      enableJavaScriptEvaluation: false,
      disableJavaScriptFileLoading: true,
      enableCSSFileLoading: false,
      enableImageFileLoading: false,
      enableIframePageLoading: false,
      handleDisabledFileLoadingAsSuccess: true,
      navigation: { disableMainFrameNavigation: true, disableChildFrameNavigation: true, disableChildPageNavigation: true },
    },
  });
  try {
    return read(new window.DOMParser().parseFromString(html, 'text/html'));
  } finally {
    window.close();
  }
}

/** An address's scheme, read as a browser does: without control characters and spaces. */
function schemeOf(address: string): string | undefined {
  return /^([a-z][a-z0-9+.-]*):/i.exec(address.replace(/[\p{Cc}\p{Z}]/gu, ''))?.[1].toLowerCase();
}

function activeContentIn(part: Element): string[] {
  const problems = [...part.querySelectorAll(ACTIVE_ELEMENTS)].map(({ tagName }) => `the article has a ${tagName.toLowerCase()} element`);
  for (const element of part.querySelectorAll('*')) {
    for (const { name, value } of element.attributes) {
      if (/^on/i.test(name)) problems.push(`the article has the attribute ${name}`);
      const scheme = ADDRESS_ATTRIBUTES.has(name.toLowerCase()) ? schemeOf(value ?? '') : undefined;
      if (scheme !== undefined && !ALLOWED_SCHEMES.has(scheme)) problems.push(`the article has an address with the scheme ${scheme}`);
    }
  }
  return problems;
}

/** A link's target id; a link that cannot be decoded is taken as it stands. */
function targetOf(href: string): string {
  try {
    return decodeURIComponent(href.slice(1));
  } catch {
    return href.slice(1);
  }
}

function anchorProblems(document: Document): string[] {
  const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id);
  const known = new Set(ids);
  const twice = new Set(ids.filter((id, index) => ids.indexOf(id) !== index));
  const missing = new Set([...document.querySelectorAll('a[href^="#"]')]
    .map((link) => targetOf(link.getAttribute('href') ?? ''))
    .filter((id) => id !== '' && !known.has(id)));
  return [...[...twice].map((id) => `the id ${id} is there twice`), ...[...missing].map((id) => `the link to #${id} has no target`)];
}

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

function documentProblems(document: Document, language: PageLanguage): string[] {
  const problems: string[] = [];
  if (document.documentElement.getAttribute('lang') !== language) problems.push(`the page's language is not ${language}`);
  if ((document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '').trim() === '') problems.push('the description is missing');
  const titles = [...document.querySelectorAll('h1')];
  if (titles.length !== 1 || titles[0].textContent.trim() === '') problems.push('the page does not have exactly one h1 with text');
  if (document.querySelector(ARTICLE_TEXT) === null) problems.push('the page has no article text');
  problems.push(...anchorProblems(document));
  for (const part of document.querySelectorAll(ARTICLE_PARTS)) problems.push(...activeContentIn(part));
  for (const block of document.querySelectorAll('script[type="application/ld+json"]')) {
    if (!isJson(block.textContent)) problems.push('a block of structured data is not valid JSON');
  }
  return problems;
}

let hintRules: Record<string, boolean> | undefined;

/** The rules the repository uses for its own pages. */
function readHintRules(): Record<string, boolean> {
  hintRules ??= JSON.parse(fs.readFileSync(path.join(ROOT_DIR, '.htmlhintrc'), 'utf8')) as Record<string, boolean>;
  return hintRules;
}

/** Everything that is wrong with one page, one line each; none for a good one. */
export function checkPage(html: string, language: PageLanguage): string[] {
  const hints = htmlhint.HTMLHint.verify(html, readHintRules()).filter(({ type }) => type === 'error');
  return [
    ...withDocument(html, (document) => documentProblems(document, language)),
    ...hints.map(({ message, line }) => `HTMLHint, line ${line}: ${message}`),
  ];
}

function countHeadings(html: string): number {
  return withDocument(html, (document) => (
    [...document.querySelectorAll(ARTICLE_TEXT)].reduce((sum, part) => sum + part.querySelectorAll('h1, h2, h3, h4, h5, h6').length, 0)
  ));
}

/** Everything that is wrong with an article's two pages, each line with its language. */
export function checkPages(pages: Readonly<Record<PageLanguage, string>>): string[] {
  const problems = PAGE_LANGUAGES.flatMap((language) => checkPage(pages[language], language).map((problem) => `${language}: ${problem}`));
  const [english, swedish] = [countHeadings(pages.en), countHeadings(pages.sv)];
  if (english !== swedish) problems.push(`sv: the article has ${swedish} headings, and the English one has ${english}`);
  return problems;
}
