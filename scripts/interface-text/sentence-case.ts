/**
 * @module interface-text/sentence-case
 * @description Sentence-case check for headings and menu items in English
 * and Swedish (AC7.1.1, FR7.1). A text passes when it starts with a capital
 * letter and every later word that starts with a capital either begins a new
 * sentence (after `.`, `!` or `?`) or is on the allow list of proper nouns
 * and abbreviations in `i18n/text-rules.json`. An allow-list entry may be
 * several words ("Citizen Intelligence Agency").
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { UiLanguage } from '../../src/browser/i18n/languages.js';
import { selectKeys, type FlatLocale, type Finding } from './parity.js';

export interface SentenceCaseRules {
  readonly sentenceCaseKeys: readonly string[];
  readonly allowed: readonly string[];
}

/** A word and where it starts in the text. */
interface Word {
  readonly text: string;
  readonly index: number;
}

const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;

const isUpper = (ch: string): boolean => ch !== ch.toLowerCase() && ch === ch.toUpperCase();
const isLower = (ch: string): boolean => ch !== ch.toUpperCase() && ch === ch.toLowerCase();

function startsSentence(text: string, index: number): boolean {
  const before = text.slice(0, index).trimEnd();
  return before === '' || /[.!?]$/.test(before);
}

/** Number of words covered by an allowed phrase starting at `words[i]`, or 0. */
function allowedPhraseLength(text: string, words: readonly Word[], i: number, allowed: readonly string[]): number {
  let best = 0;
  for (const phrase of allowed) {
    const start = words[i]!.index;
    if (!text.startsWith(phrase, start)) continue;
    const next = text.charAt(start + phrase.length);
    if (next && /[\p{L}\p{N}]/u.test(next)) continue;
    best = Math.max(best, phrase.split(/\s+/).length);
  }
  return best;
}

/** The first word that breaks sentence case, or `null` when the text passes. */
export function sentenceCaseViolation(text: string, allowed: readonly string[]): string | null {
  const words: Word[] = [...text.matchAll(WORD_RE)].map((m) => ({ text: m[0], index: m.index ?? 0 }));
  for (let i = 0; i < words.length; i++) {
    const phrase = allowedPhraseLength(text, words, i, allowed);
    if (phrase > 0) { i += phrase - 1; continue; }
    const word = words[i]!;
    const first = word.text.charAt(0);
    if (startsSentence(text, word.index)) {
      if (isLower(first)) return word.text;
    } else if (isUpper(first)) {
      return word.text;
    }
  }
  return null;
}

/** Check the sentence-case keys of one language's texts. */
export function checkSentenceCase(texts: FlatLocale, language: UiLanguage, rules: SentenceCaseRules): Finding[] {
  const findings: Finding[] = [];
  for (const [key, value] of selectKeys(texts, rules.sentenceCaseKeys)) {
    const word = sentenceCaseViolation(value, rules.allowed);
    if (word !== null) {
      findings.push({
        check: 'sentence-case',
        language,
        key,
        message: `${key} (${language}) is not in sentence case at "${word}": "${value}"`,
      });
    }
  }
  return findings;
}
