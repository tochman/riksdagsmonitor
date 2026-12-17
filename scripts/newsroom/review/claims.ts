/**
 * @module scripts/newsroom/review/claims
 * @description Finds the sentences of an article that leave no room for an
 * exception (US-0209). Two of them were wrong in the election article of
 * 2026-12-17 and no reviewer saw it, so the source reviewer now has to answer
 * for each. Finding too many costs a line of its answer, and no more. Pure
 * functions only.
 */

import { oneLine } from '../translate/types.js';

/** The most sentences one review answers for; the longest article so far had 21. */
export const MAX_CLAIMS = 30;

/** How much of a sentence the list shows: the whole article stands beside it. */
const MAX_START_CHARS = 90;

/** Sections that the website adds, the same in every article. */
const ADDED_SECTION = /^## (?:Reader Intelligence Guide|Article Sources)\b/;

/** Words without exception. A "no" that is a vote, as in "324 no" or "voted no", is left out. */
const ABSOLUTE = /\b(?:every(?:one|body|thing)?|(?<!\bat )all|none|nobody|nothing|never|always|only|neither)\b|(?<!\b(?:vot(?:e|es|ed|ing)|\d+|an?|or)\s)\bno\b(?!\s+votes?\b)(?=\s+[\p{L}\d])/iu;

const SENTENCES = new Intl.Segmenter('en', { granularity: 'sentence' });

/** The claims as the source reviewer is sent them: a number and how the sentence starts, one JSON object per line. */
export function claimList(markdown: string): string {
  return absoluteClaims(markdown)
    .map((sentence, index) => JSON.stringify({ number: index + 1, starts: oneLine(sentence, MAX_START_CHARS) }))
    .join('\n');
}

/** The absolute claims of an article in Markdown, in order and each once. */
export function absoluteClaims(markdown: string): string[] {
  const own = markdown.split(/^(?=## )/m).filter((section) => !ADDED_SECTION.test(section)).join('');
  // The website's comments stand on lines of their own, and the article check refuses any from the writer.
  const sentences = own.split('\n').filter((line) => !line.startsWith('<!--')).flatMap((line) => line.split('|'))
    .map((part) => part.trim().replace(/^(?:#{1,6}|[-*+]|\d+\.)\s+/, ''))
    .flatMap((part) => [...SENTENCES.segment(part)].map(({ segment }) => segment.replace(/^[*_]+\s+/, '').trim()));
  return [...new Set(sentences.filter((sentence) => ABSOLUTE.test(sentence)))].slice(0, MAX_CLAIMS);
}
