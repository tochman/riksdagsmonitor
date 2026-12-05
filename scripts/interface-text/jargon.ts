/**
 * @module interface-text/jargon
 * @description Banned-jargon check for the English and Swedish interface
 * texts (AC7.1.2, FR7.1). Terms come from `i18n/jargon-terms.json` and match
 * as whole words or phrases, ignoring case; a term inside a longer word does
 * not match.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { UiLanguage } from '../../src/browser/i18n/languages.js';
import type { JargonTerm } from './records.js';
import { selectKeys, type FlatLocale, type Finding } from './parity.js';

export interface JargonRules {
  readonly checkedKeys: readonly string[];
  readonly terms: readonly JargonTerm[];
}

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function termPattern(term: string): RegExp {
  const body = term.trim().split(/\s+/).map(escapeRegExp).join('\\s+');
  return new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, 'iu');
}

/** The first banned term in `text`, or `null`. */
export function findJargon(text: string, terms: readonly JargonTerm[]): JargonTerm | null {
  return terms.find((t) => termPattern(t.term).test(text)) ?? null;
}

/** Check the checked keys of one language's texts for banned terms. */
export function checkJargon(texts: FlatLocale, language: UiLanguage, rules: JargonRules): Finding[] {
  const findings: Finding[] = [];
  for (const [key, value] of selectKeys(texts, rules.checkedKeys)) {
    const found = findJargon(value, rules.terms);
    if (found) {
      findings.push({
        check: 'jargon',
        language,
        key,
        message: `${key} (${language}) uses the banned term "${found.term}": ${found.reason}`,
      });
    }
  }
  return findings;
}
