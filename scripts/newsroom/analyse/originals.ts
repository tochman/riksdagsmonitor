/**
 * @module scripts/newsroom/analyse/originals
 * @description The Swedish words behind an article's quotations, for the
 * translator (US-0508). The writer quotes from the excerpts that the
 * specialists copied, so those are what a Swedish quotation must hold. An
 * excerpt counts only when its words stand in the document, because a
 * specialist is a model too. The documents that the article quotes come first:
 * twice on 2026-12-17 the quoted sentence fell off the end of a full list, and
 * the translator put another one in its place. Pure functions only.
 */

import type { BundleDocument } from '../bundle/types.js';
import { holdsQuotation, holdsWords, plainWords } from '../translate/quotations.js';
import { MAX_ORIGINALS_CHARS, oneLine } from '../translate/types.js';
import type { Evidence, Handoff } from './handoff.js';

/** Longer than any excerpt a handoff may hold. */
const MAX_EXCERPT_LINE_CHARS = 400;

/** The first finding of every specialist, then the second of each, and so on. */
function evidenceByRank(handoffs: readonly Handoff[]): Evidence[] {
  const ranks = Math.max(0, ...handoffs.map(({ findings }) => findings.length));
  return Array.from({ length: ranks }, (_value, rank) => rank)
    .flatMap((rank) => handoffs.flatMap(({ findings }) => findings.slice(rank, rank + 1).flatMap(({ evidence }) => evidence)));
}

/** The documents named in a line with a quotation or, when it names none, in the last line before it that does. */
function quotedDocuments(article: string, dokIds: readonly string[]): Set<string> {
  const quoted = new Set<string>();
  let named: string[] = [];
  for (const line of article.split('\n')) {
    const here = dokIds.filter((dokId) => line.includes(dokId));
    if (here.length > 0) named = here;
    if (holdsQuotation(line)) named.forEach((dokId) => quoted.add(dokId));
  }
  return quoted;
}

/**
 * One line per title and excerpt, as `<dokId>: <words>`, of the documents that
 * the article names. The excerpts of those it quotes come first.
 */
export function originalQuotations(article: string, documents: readonly BundleDocument[], handoffs: readonly Handoff[]): string[] {
  const named = new Map(documents.filter(({ dokId }) => article.includes(dokId)).map((doc) => [doc.dokId, doc]));
  const texts = new Map([...named].map(([dokId, { title, summary, fullTextExcerpt = '' }]) => [dokId, [title, summary, fullTextExcerpt].map(plainWords)]));
  const excerpts = evidenceByRank(handoffs)
    .map(({ source, excerpt }) => {
      const line = oneLine(excerpt.replace(/\s+/g, ' ').replace(/\s*…$/, ''), MAX_EXCERPT_LINE_CHARS);
      return { source, excerpt: line, words: plainWords(line) };
    })
    .filter(({ source, words }) => words !== '' && texts.get(source)?.some((text) => holdsWords(text, words)) === true);
  // One that stands inside another adds nothing, and of two equal ones the first stays.
  const unique = excerpts.filter(({ source, words }, index) => !excerpts.some((other, place) => (
    place !== index && other.source === source && (other.words === words ? place < index : holdsWords(other.words, words))
  )));
  const quoted = quotedDocuments(article, [...named.keys()]);
  const excerptLines = (wanted: boolean): string[] => unique
    .filter(({ source }) => quoted.has(source) === wanted).map(({ source, excerpt }) => `${source}: ${excerpt}`);
  const lines: string[] = [];
  let length = 0;
  for (const line of [
    ...excerptLines(true),
    ...[...named.values()].map(({ dokId, title }) => `${dokId}: ${oneLine(title)}`),
    ...excerptLines(false),
  ]) {
    length += line.length + 1;
    if (length > MAX_ORIGINALS_CHARS) break;
    lines.push(line);
  }
  return lines;
}
