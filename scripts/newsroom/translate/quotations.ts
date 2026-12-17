/**
 * @module scripts/newsroom/translate/quotations
 * @description Checks that a Swedish article quotes people in their own
 * words (US-0508). The English article quotes in translation, and a
 * translation of that back into Swedish is not what the person wrote. Pure
 * functions with linear work, because the text may be hostile.
 */

import { makeMismatch, oneLine, type Mismatch } from './types.js';

/** A shorter passage in quotation marks is a term or a name. */
const MIN_QUOTED_WORDS = 4;

const QUOTATION_MARK = /[”“„"»«]/;

/** Where a quotation leaves something out. */
const LEFT_OUT = /\[?(?:…|\.{3})\]?/;

/** "(översatt)" after words that should be the original ones. */
const CALLED_TRANSLATED = /\(\s{0,5}översatt[^)\n]{0,40}\)/giu;

/** The words alone, so that marks, emphasis, spaces and kinds of hyphen do not count. */
export function plainWords(text: string): string {
  return (text.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(' ');
}

/** True when the words stand in the text one after the other. */
export function holdsWords(text: string, words: string): boolean {
  return ` ${text} `.includes(` ${words} `);
}

/** The passages in quotation marks. Where a mark has no partner nothing is read, since the pairs would be wrong. */
function quotedPassages(text: string): string[] {
  return text.split(/\n{2,}|\|/).flatMap((part) => {
    const pieces = part.split(QUOTATION_MARK);
    return pieces.length % 2 === 0 ? [] : pieces.filter((_piece, index) => index % 2 === 1);
  });
}

const isLong = (passage: string): boolean => plainWords(passage).split(' ').length >= MIN_QUOTED_WORDS;

/** True when the text quotes more than a term or a name. */
export function holdsQuotation(text: string): boolean {
  return quotedPassages(text).some(isLong);
}

/** A mismatch for every longer quotation that is not in the originals, and for every "(översatt)". */
export function checkQuotations(text: string, originals: readonly string[]): Mismatch[] {
  const known = originals.map(plainWords);
  const foreign = quotedPassages(text).filter((passage) => {
    if (!isLong(passage)) return false;
    const parts = passage.split(LEFT_OUT).map(plainWords).filter((words) => words !== '');
    return !known.some((original) => parts.every((words) => holdsWords(original, words)));
  });
  return [
    ...foreign.map((passage) => makeMismatch('quotations', 'different', `not the original words: "${oneLine(passage, 120)}"`)),
    ...(text.match(CALLED_TRANSLATED) ?? []).map((found) => makeMismatch('quotations', 'extra', found)),
  ];
}
