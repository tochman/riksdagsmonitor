/**
 * @module tests/validators/news-translations/language
 * @description Per-rule unit tests for the language helpers
 *              (`getLanguageCode`, `BCP47_TAG`, `OG_LOCALE_EXPECTED`,
 *              `NON_SWEDISH_LANGS`). Pinned from the deleted
 *              `tests/validate-news-translations.test.ts` (commit
 *              `52f9743f78~1`, "Language code detection" `describe` block)
 *              and narrowed to the two build languages (en, sv): news
 *              articles are published in English and Swedish only.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */
import { describe, expect, it } from 'vitest';

import {
  BCP47_TAG,
  NON_SWEDISH_LANGS,
  OG_LOCALE_EXPECTED,
  getLanguageCode,
} from '../../../scripts/validators/news-translations/language.js';

describe('getLanguageCode', () => {
  it.each([
    ['2026-02-14-test-en.html', 'en'],
    ['2026-04-09-committee-de.html', 'de'],
    ['anything-fr.html', 'fr'],
    ['weekly-es.html', 'es'],
    ['rtl-ar.html', 'ar'],
    ['rtl-he.html', 'he'],
    ['cjk-ja.html', 'ja'],
    ['cjk-ko.html', 'ko'],
    ['cjk-zh.html', 'zh'],
    ['nordic-da.html', 'da'],
    ['nordic-no.html', 'no'],
    ['nordic-fi.html', 'fi'],
    ['euro-nl.html', 'nl'],
    ['svensk-sv.html', 'sv'],
  ])('parses %s → %s', (filename, expected) => {
    expect(getLanguageCode(filename)).toBe(expected);
  });

  it('returns null when filename has no trailing language suffix', () => {
    expect(getLanguageCode('invalid.html')).toBeNull();
    expect(getLanguageCode('2026-04-09-no-suffix.html')).toBeNull();
    expect(getLanguageCode('plain.html')).toBeNull();
  });

  it('rejects suffixes longer than two letters', () => {
    expect(getLanguageCode('test-eng.html')).toBeNull();
    expect(getLanguageCode('test-nbno.html')).toBeNull();
  });
});

describe('BCP47_TAG', () => {
  it('covers exactly the two build languages (en, sv)', () => {
    expect(BCP47_TAG).toEqual({ en: 'en', sv: 'sv' });
  });

  it('has no entry for languages that are no longer built', () => {
    expect(BCP47_TAG['no']).toBeUndefined();
    expect(BCP47_TAG['de']).toBeUndefined();
  });
});

describe('OG_LOCALE_EXPECTED', () => {
  it.each([
    ['en', 'en_US'],
    ['sv', 'sv_SE'],
  ])('maps %s to %s', (lang, locale) => {
    expect(OG_LOCALE_EXPECTED[lang]).toBe(locale);
  });

  it('covers exactly the two build languages', () => {
    expect(Object.keys(OG_LOCALE_EXPECTED).sort()).toEqual(['en', 'sv']);
  });
});

describe('NON_SWEDISH_LANGS', () => {
  it('does not include Swedish', () => {
    expect((NON_SWEDISH_LANGS as readonly string[]).includes('sv')).toBe(false);
  });

  it('includes the one non-Swedish build language (en)', () => {
    expect(NON_SWEDISH_LANGS).toEqual(['en']);
  });
});
