/**
 * @module Tests/RenderLib/Seo/BudgetWindows
 * @category Intelligence Operations / Tests
 * @name SERP budget windows — EN/SV matrix
 *
 * @description
 * Verifies the per-language SERP budgets in
 * `scripts/render-lib/aggregator/seo/serp-budgets.ts` against the
 * canonical contract in `.github/prompts/seo-metadata-contract.md` §4:
 *
 *   - Latin LTR (`en sv`) → title 55-70, desc 140-200
 *
 * Articles are built in English and Swedish only; any other code falls
 * back to the EN window.
 *
 * Also exercises the renderer's `buildSeoTitle` and `buildSeoDescription`
 * for both build languages so a single broken language code is caught in a
 * single test rather than as a downstream rendering regression.
 *
 * Pre-2026-05-24 the renderer hardcoded 70-char title / 200-char
 * description for every language, shipping CJK SERP entries at ~3× the
 * visual budget and RTL at ~15 % over.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import {
  LANG_TITLE_WINDOWS,
  LANG_DESCRIPTION_WINDOWS,
  titleWindowForLanguage,
  descriptionWindowForLanguage,
  normalisePrimaryLangSubtag,
} from '../scripts/render-lib/aggregator/seo/serp-budgets.js';
import {
  buildSeoTitle,
  buildSeoDescription,
} from '../scripts/render-lib/article-seo.js';

const SUPPORTED_LANGS = [
  'en',
  'sv',
] as const;

const LATIN_LTR = ['en', 'sv'];

describe('serp-budgets — contract parity for the EN/SV build languages', () => {
  it('declares every supported language in LANG_TITLE_WINDOWS', () => {
    for (const lang of SUPPORTED_LANGS) {
      expect(LANG_TITLE_WINDOWS[lang], `missing title window for ${lang}`).toBeDefined();
    }
  });

  it('declares every supported language in LANG_DESCRIPTION_WINDOWS', () => {
    for (const lang of SUPPORTED_LANGS) {
      expect(
        LANG_DESCRIPTION_WINDOWS[lang],
        `missing description window for ${lang}`,
      ).toBeDefined();
    }
  });

  it.each(LATIN_LTR)('honours the Latin LTR contract for %s (55-70 / 140-200)', (lang) => {
    expect(LANG_TITLE_WINDOWS[lang]).toEqual({ softMin: 55, hardMax: 70 });
    expect(LANG_DESCRIPTION_WINDOWS[lang]).toEqual({ softMin: 140, hardMax: 200 });
  });

  it('declares exactly the two build languages (en, sv)', () => {
    expect(Object.keys(LANG_TITLE_WINDOWS).sort()).toEqual(['en', 'sv']);
    expect(Object.keys(LANG_DESCRIPTION_WINDOWS).sort()).toEqual(['en', 'sv']);
  });
});

describe('normalisePrimaryLangSubtag — BCP-47 → primary subtag', () => {
  it.each([
    ['zh-CN', 'zh'],
    ['zh-Hans-CN', 'zh'],
    ['JA', 'ja'],
    ['Ar', 'ar'],
    ['  de  ', 'de'],
    ['nb-NO', 'nb'],
    ['en_US', 'en'],
  ])('normalises %s → %s', (input, expected) => {
    expect(normalisePrimaryLangSubtag(input)).toBe(expected);
  });

  it('returns null for null / undefined / whitespace', () => {
    expect(normalisePrimaryLangSubtag(null)).toBeNull();
    expect(normalisePrimaryLangSubtag(undefined)).toBeNull();
    expect(normalisePrimaryLangSubtag('   ')).toBeNull();
  });
});

describe('titleWindowForLanguage / descriptionWindowForLanguage — fallback', () => {
  it('falls back to EN window for null / undefined / unknown lang', () => {
    const enT = LANG_TITLE_WINDOWS.en;
    const enD = LANG_DESCRIPTION_WINDOWS.en;
    expect(titleWindowForLanguage(null)).toEqual(enT);
    expect(titleWindowForLanguage(undefined)).toEqual(enT);
    expect(titleWindowForLanguage('xx-YY')).toEqual(enT);
    expect(descriptionWindowForLanguage(null)).toEqual(enD);
    expect(descriptionWindowForLanguage(undefined)).toEqual(enD);
    expect(descriptionWindowForLanguage('xx-YY')).toEqual(enD);
  });

  it('resolves BCP-47 region variants to the primary-subtag window', () => {
    // sv-SE, sv_FI, SV → all map to the sv window
    expect(titleWindowForLanguage('sv-SE')).toEqual(LANG_TITLE_WINDOWS.sv);
    expect(titleWindowForLanguage('sv_FI')).toEqual(LANG_TITLE_WINDOWS.sv);
    expect(descriptionWindowForLanguage('en-Latn-GB')).toEqual(
      LANG_DESCRIPTION_WINDOWS.en,
    );
    expect(titleWindowForLanguage('SV')).toEqual(LANG_TITLE_WINDOWS.sv);
  });

  it('falls back to the EN window for languages no longer built (ja, ar)', () => {
    expect(titleWindowForLanguage('ja')).toEqual(LANG_TITLE_WINDOWS.en);
    expect(descriptionWindowForLanguage('ar')).toEqual(LANG_DESCRIPTION_WINDOWS.en);
  });
});

describe('buildSeoTitle — EN/SV matrix never overshoots hardMax', () => {
  // A pathologically long H1 (>140 chars in every script) — the renderer
  // must clamp to the per-language hardMax for every supported language.
  const LONG_H1s: Record<string, string> = {
    en: 'Sweden Abolishes Permanent Residence and Expands Security Deportation: A Pre-Election Legislative Reckoning That Shapes the 2026 Campaign',
    sv: 'Sverige Avskaffar Permanent Uppehållstillstånd och Utökar Säkerhetsutvisning: En Förvalslagstiftningsuppgörelse Som Formar 2026 Års Kampanj',
  };

  it.each(SUPPORTED_LANGS)(
    'clamps a long H1 to ≤ hardMax for lang=%s',
    (lang) => {
      const h1 = LONG_H1s[lang]!;
      const { hardMax } = titleWindowForLanguage(lang);
      const result = buildSeoTitle({
        title: h1,
        description: '',
        lang,
        date: '2026-05-22',
        articleTypeLabel: 'Motions',
        articleTypeId: 'motions',
      });
      expect(
        result.length,
        `lang=${lang} result="${result}" (length=${result.length}) exceeds hardMax=${hardMax}`,
      ).toBeLessThanOrEqual(hardMax);
    },
  );

  it('Latin LTR: existing 70-char SERP budget unchanged for EN', () => {
    const h1 = 'Sweden Abolishes Permanent Residence and Expands Security Deportation: A Pre-Election Legislative Reckoning';
    const result = buildSeoTitle({
      title: h1,
      description: '',
      lang: 'en',
      date: '2026-05-22',
      articleTypeLabel: 'Motions',
      articleTypeId: 'motions',
    });
    expect(result.length).toBeLessThanOrEqual(70);
  });
});

describe('buildSeoDescription — EN/SV matrix never overshoots hardMax', () => {
  // A pathologically long description (≥250 chars) for every language.
  const LONG_DESC = {
    en: 'Sweden\'s Riksdag has voted to abolish permanent residence and expand security-based deportation in a sweeping pre-election legislative package that consolidates the Tidö coalition\'s migration agenda and reshapes Sweden\'s integration regime for the next decade by tightening pathways to citizenship across multiple statutory channels.',
    sv: 'Sveriges Riksdag har röstat för att avskaffa permanent uppehållstillstånd och utöka säkerhetsutvisning i ett omfattande förvalslagstiftningspaket som befäster Tidökoalitionens migrationsagenda och omformar Sveriges integrationsregim för det kommande decenniet genom att skärpa vägar till medborgarskap.',
  } as const;

  it.each(SUPPORTED_LANGS)(
    'clamps a long description to ≤ hardMax for lang=%s',
    (lang) => {
      const description = LONG_DESC[lang]!;
      const { hardMax } = descriptionWindowForLanguage(lang);
      const result = buildSeoDescription({
        title: 'Test',
        description,
        lang,
        date: '2026-05-22',
        articleTypeLabel: 'Motions',
        articleTypeId: 'motions',
      });
      expect(
        result.length,
        `lang=${lang} result.length=${result.length} exceeds hardMax=${hardMax}`,
      ).toBeLessThanOrEqual(hardMax);
    },
  );

  it('falls back to EN 200-char budget when lang is omitted', () => {
    const desc = LONG_DESC.en;
    const result = buildSeoDescription({
      title: 'Test',
      description: desc,
      // @ts-expect-error — exercising the no-lang fallback path
      lang: undefined,
      date: '2026-05-22',
      articleTypeLabel: 'Motions',
      articleTypeId: 'motions',
    });
    expect(result.length).toBeLessThanOrEqual(200);
  });

  it('synthesises a non-empty description from the title when description is empty', () => {
    const result = buildSeoDescription({
      title: 'Sweden Passes Counter-Drone Defence Package',
      description: '',
      lang: 'en',
      date: '2026-04-03',
      articleTypeLabel: 'Breaking News',
      articleTypeId: 'breaking',
    });
    expect(result.length).toBeGreaterThan(0);
    expect(result).toContain('Sweden Passes Counter-Drone Defence Package');
  });

  it('synthesises from the localized article-type label when both description and title are empty', () => {
    const result = buildSeoDescription({
      title: '   ',
      description: '   ',
      lang: 'sv',
      date: '2026-04-03',
      articleTypeLabel: 'Lagförslag',
      articleTypeId: 'propositions',
    });
    expect(result.length).toBeGreaterThan(0);
    expect(result).toBe('Lagförslag');
  });
});
