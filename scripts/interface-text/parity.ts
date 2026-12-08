/**
 * @module interface-text/parity
 * @description Locale helpers and the key-parity check: every English key
 * must exist in all 14 interface locales (AC7.2.1, FR7.2).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { SUPPORTED_LANGUAGES, type UiLanguage } from '../../src/browser/i18n/languages.js';

/** A locale flattened to dotted keys (`frame.menu.news` → `News`). */
export type FlatLocale = ReadonlyMap<string, string>;

/** Which check produced a finding. */
export type CheckName = 'parity' | 'sentence-case' | 'jargon' | 'approval' | 'native-check';

/** One problem found by a check, naming the key and/or language. */
export interface Finding {
  readonly check: CheckName;
  readonly language: UiLanguage;
  readonly key?: string;
  readonly message: string;
}

/** Build a value for each of the 14 interface languages. */
export function perLanguage<T>(build: (language: UiLanguage) => T): Record<UiLanguage, T> {
  const out = {} as Record<UiLanguage, T>;
  for (const language of SUPPORTED_LANGUAGES) out[language] = build(language);
  return out;
}

/** Flatten a nested locale object into dotted keys. Non-string leaves are ignored. */
export function flattenLocale(tree: Readonly<Record<string, unknown>>, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const dotted = `${prefix}${key}`;
    if (typeof value === 'string') out.set(dotted, value);
    else if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [k, v] of flattenLocale(value as Record<string, unknown>, `${dotted}.`)) out.set(k, v);
    }
  }
  return out;
}

/** Whether `key` matches a pattern such as `frame.*` or `frame.subscribe`. */
export function matchesKeyPattern(key: string, pattern: string): boolean {
  if (pattern.endsWith('.*')) return key.startsWith(pattern.slice(0, -1));
  return key === pattern;
}

/** The entries of `texts` whose keys match any of `patterns`, sorted by key. */
export function selectKeys(texts: FlatLocale, patterns: readonly string[]): Array<[string, string]> {
  return [...texts]
    .filter(([key]) => patterns.some((p) => matchesKeyPattern(key, p)))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Every English key must exist, non-empty, in every other language. */
export function checkParity(locales: Readonly<Record<UiLanguage, FlatLocale>>): Finding[] {
  const english = locales.en;
  const findings: Finding[] = [];
  for (const language of SUPPORTED_LANGUAGES) {
    if (language === 'en') continue;
    const texts = locales[language];
    for (const key of english.keys()) {
      if (!texts?.get(key)?.trim()) {
        findings.push({ check: 'parity', language, key, message: `${key} is missing in ${language}` });
      }
    }
  }
  return findings;
}
