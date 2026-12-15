/**
 * @module scripts/newsroom/analyse/references
 * @description Checks that an article refers only to what its writer was
 * given, and holds no HTML, comment, fence or foreign address (US-0207, U4:
 * BR2.3, NFR2.4, NFR4.4). Documents may hold hostile text and the article is
 * published, so a web address counts as given only when code took it from the
 * bundle. Pure functions; all work is linear, because the text may be hostile.
 */

import { extractDokIds } from '../../agentic/gate-checks/per-document-coverage.js';
import { readMarkdown, type MarkdownText } from '../../render-lib/markdown/markdown-readers.js';
import { oneLine } from '../translate/types.js';
import { BRIEF_FILE } from './parts.js';

/** Longest title, so that search engines show all of it. */
export const MAX_ARTICLE_TITLE_CHARS = 70;

/** Longest reference shown in a failure. */
const MAX_SHOWN_CHARS = 150;

/** No document id is nearly this long; a longer run of letters is cut, because the extractor is slow on one. */
const MAX_TOKEN_CHARS = 64;

/** A parliamentary number such as 2026/27:123 or 2026/27:FiU5. */
const NUMBER = /(?<!\d)\d{4}\/\d{2}(?:\d{2})?:[A-Za-zÅÄÖåäö]{0,10}\d+/g;

/** The references in a text, or those a writer was given. */
export interface References {
  dokIds: ReadonlySet<string>;
  numbers: ReadonlySet<string>;
  addresses: ReadonlySet<string>;
}

function read(text: string, markdown: MarkdownText): References {
  const tokens = (text.match(/[A-Za-z0-9]+/g) ?? []).map((token) => token.slice(0, MAX_TOKEN_CHARS));
  return {
    dokIds: new Set(extractDokIds(tokens.join(' '))),
    numbers: new Set(text.match(NUMBER) ?? []),
    addresses: new Set(markdown.links.keys()),
  };
}

/** Every document id, parliamentary number and address in a text. */
export function referencesIn(text: string): References {
  return read(text, readMarkdown(text));
}

/**
 * What the writer may refer to: ids and numbers from every text it was sent,
 * and only the addresses that code filled in. An address inside a title or an
 * excerpt is not given.
 */
export function givenReferences({ texts, addresses }: { texts: readonly string[]; addresses: readonly string[] }): References {
  const { dokIds, numbers } = referencesIn([...texts, ...addresses].join('\n\n'));
  // In running text an address is read without its last punctuation, so both forms count.
  return { dokIds, numbers, addresses: new Set(addresses.flatMap((address) => [address, ...referencesIn(address).addresses])) };
}

/** An address that a browser and a person read alike: no other scheme, no space, no hidden character. */
export function isPlainAddress(address: string): boolean {
  return /^https?:\/\/[^\s\p{C}]+$/u.test(address) && !address.includes('&#');
}

/** An e-mail address in running text, which the renderer turns into a link. It starts only where a name can start, so that a long run of letters is read once. */
const EMAIL = /(?<![\w.+-])[\w.+-]+@(?:[\w-]+\.)+[\w-]*[A-Za-z]/g;

const FENCE =/^[ \t]*(?:```|~~~)/m;

/** What one file of the article must not hold, one line each (BR2.3). */
export function checkText(file: string, text: string, given: References): string[] {
  const markdown = readMarkdown(text);
  const found = read(text, markdown);
  const show = (value: string): string => oneLine(value, MAX_SHOWN_CHARS);
  const messages: string[] = [];
  for (const id of found.dokIds) if (!given.dokIds.has(id)) messages.push(`the document id ${show(id)} was not given to you`);
  for (const number of found.numbers) if (!given.numbers.has(number)) messages.push(`the number ${show(number)} was not given to you`);
  for (const address of found.addresses) {
    if (!isPlainAddress(address)) messages.push(`the address ${show(address)} is not a plain web address`);
    else if (!given.addresses.has(address)) messages.push(`the address ${show(address)} was not given to you`);
  }
  for (const email of new Set(markdown.prose.match(EMAIL))) messages.push(`the e-mail address ${show(email)} is not allowed`);
  if (markdown.tags.size > 0) messages.push(`HTML tags are not allowed: ${show([...markdown.tags.keys()].join(', '))}`);
  if (text.includes('<!--')) messages.push('HTML comments are not allowed');
  if (markdown.fences.length > 0 || FENCE.test(text)) messages.push('code blocks and diagrams are not allowed');
  return messages.map((message) => `${file}: ${message}`);
}

/** The first line of the brief is the article's title. */
export function checkTitle(brief: string): string[] {
  const title = /^# +(\S.*)$/.exec(brief.split('\n', 1)[0])?.[1].trim();
  if (title === undefined) return [`${BRIEF_FILE}: the first line must be the title, as "# " and the text`];
  return title.length <= MAX_ARTICLE_TITLE_CHARS
    ? []
    : [`${BRIEF_FILE}: the title has ${title.length} characters, and at most ${MAX_ARTICLE_TITLE_CHARS} are allowed`];
}
