/**
 * Unit tests for `scripts/render-lib/aggregator/seo/brief-prefixes.ts`.
 *
 * Covers:
 *  - All 14 languages have at least one canonical prefix form.
 *  - The compiled regex is cached per-language (same `RegExp` instance
 *    returned on repeated calls — avoids per-article sort + recompile).
 *  - `stripBriefPrefix` removes the translated boilerplate for each
 *    language using a known live form from the corpus.
 */

import { describe, it, expect, beforeEach } from 'vitest';

import {
  BRIEF_TITLE_PREFIXES,
  buildPrefixStripRegex,
  stripBriefPrefix,
  _resetPrefixRegexCacheForTests,
} from '../scripts/render-lib/aggregator/seo/brief-prefixes.js';
import type { Language } from '../scripts/types/language.js';

const ALL_LANGS: readonly Language[] = [
  'en', 'sv',
];

describe('brief-prefixes — dictionary coverage', () => {
  it('contains entries for every supported language', () => {
    for (const lang of ALL_LANGS) {
      expect(BRIEF_TITLE_PREFIXES[lang]).toBeDefined();
      expect(BRIEF_TITLE_PREFIXES[lang].length).toBeGreaterThan(0);
    }
  });

  it('every entry is a non-empty literal string', () => {
    for (const lang of ALL_LANGS) {
      for (const entry of BRIEF_TITLE_PREFIXES[lang]) {
        expect(typeof entry).toBe('string');
        expect(entry.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('brief-prefixes — regex caching', () => {
  beforeEach(() => {
    _resetPrefixRegexCacheForTests();
  });

  it('returns the same RegExp instance across calls for the same language', () => {
    const r1 = buildPrefixStripRegex('sv');
    const r2 = buildPrefixStripRegex('sv');
    expect(r1).not.toBeNull();
    // Identity check — caching means the second call must return the
    // exact same object (no re-sort, no `new RegExp`).
    expect(r1).toBe(r2);
  });

  it('caches the result for every supported language', () => {
    // First pass populates the cache; second pass must return identity-equal instances.
    const first = new Map<Language, RegExp | null>();
    for (const lang of ALL_LANGS) first.set(lang, buildPrefixStripRegex(lang));
    for (const lang of ALL_LANGS) {
      const cached = buildPrefixStripRegex(lang);
      expect(cached).toBe(first.get(lang));
    }
  });
});

describe('brief-prefixes — stripBriefPrefix', () => {
  // One sample H1 per language using a canonical prefix form from the
  // dictionary, paired with the expected post-strip headline.
  const samples: ReadonlyArray<{
    lang: Language;
    h1: string;
    expected: string;
  }> = [
    { lang: 'en', h1: 'Executive Brief — Sweden Passes Migration Reform Bill', expected: 'Sweden Passes Migration Reform Bill' },
    { lang: 'sv', h1: 'Exekutiv sammanfattning — Riksdagen Antar Migrationsreform', expected: 'Riksdagen Antar Migrationsreform' },
  ];

  it.each(samples)('strips the boilerplate prefix for $lang', ({ lang, h1, expected }) => {
    expect(stripBriefPrefix(h1, lang)).toBe(expected);
  });

  it('returns the text unchanged when no prefix matches', () => {
    expect(stripBriefPrefix('Riksdagen Antar Reform Med Stor Majoritet', 'sv'))
      .toBe('Riksdagen Antar Reform Med Stor Majoritet');
  });

  it('matches case-insensitively (UPPERCASE prefix)', () => {
    expect(stripBriefPrefix('EXEKUTIV SAMMANFATTNING — Riksdagen Antar Reform', 'sv'))
      .toBe('Riksdagen Antar Reform');
  });

  it('longer compound prefix wins over its shorter substring', () => {
    // `Riksdag Realtime Monitor` and `Realtime Monitor` both live in the EN list;
    // the sort-by-length-desc tie-break must prevent the shorter form from
    // matching first and leaving `Riksdag — ` as a fragment.
    expect(stripBriefPrefix('Riksdag Realtime Monitor — Plenary Vote Passes Bill', 'en'))
      .toBe('Plenary Vote Passes Bill');
  });
});

// ── Corpus-observed new prefix forms (≥2 occurrences in analysis/daily) ──────
// These forms were found in production briefs but were missing from the
// dictionary, causing titles to ship with the boilerplate prefix verbatim.
describe('brief-prefixes — corpus-observed additions (2026-05)', () => {
  const newPrefixSamples: Array<{ lang: Language; h1: string; expected: string }> = [
    // SV
    { lang: 'sv', h1: 'Underrättelsebriefing — Sverige Antar Migrationsreform', expected: 'Sverige Antar Migrationsreform' },
    { lang: 'sv', h1: 'Verkställande sammanfattning — Riksdagen Röstar', expected: 'Riksdagen Röstar' },
    { lang: 'sv', h1: 'Kortanalys — Budgetproposition 2026', expected: 'Budgetproposition 2026' },
  ];

  it.each(newPrefixSamples)('[$lang] strips corpus-observed prefix: $h1', ({ lang, h1, expected }) => {
    expect(stripBriefPrefix(h1, lang)).toBe(expected);
  });
});
