/**
 * @module scripts/newsroom/collect/digest
 * @description Plain-text digests of fetched content (BR3.4, NFR5.4). Fetched
 * text is data: markup, scripts and styles are removed, common entities are
 * decoded, stray angle brackets are dropped, and the result is cut to the
 * digest cap. Pure functions only.
 */

import { DIGEST_MAX_CHARS } from '../bundle/types.js';

const ENTITIES: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&lt;': ' ',
  '&gt;': ' ',
};

/** Removes markup from one text and collapses its whitespace. */
export function stripMarkup(text: string): string {
  return text
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/?[A-Za-z][^>]*>/g, ' ')
    .replace(/&(amp|quot|#39|apos|nbsp|lt|gt);/g, (entity) => ENTITIES[entity] ?? ' ')
    .replace(/[<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cuts a text to `max` characters, marking a cut with an ellipsis. */
export function cutText(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

/** A plain-text digest of at most {@link DIGEST_MAX_CHARS} characters. */
export function toDigest(text: string, max: number = DIGEST_MAX_CHARS): string {
  return cutText(stripMarkup(text), max);
}

/** Joins clean, non-empty lines into one digest. */
export function digestLines(lines: readonly string[], max: number = DIGEST_MAX_CHARS): string {
  const clean = lines.map(stripMarkup).filter((line) => line.length > 0);
  return cutText(clean.join('\n'), max);
}
