/**
 * @file tests/design-foundation/frame-locales.test.ts
 * @description The page frame's interface texts (`frame` namespace): every
 * key exists, non-empty, in all 14 locale files (AC7.2.1), the English texts
 * are the agreed plain ones, and the English and Swedish texts pass the
 * sentence-case and jargon checks with the project's own records (AC7.1.1,
 * AC7.1.2).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SUPPORTED_LANGUAGES } from '../../src/browser/i18n/languages.js';
import { checkJargon, checkSentenceCase, loadInterfaceTexts } from '../../scripts/interface-text/index.js';
import { parseFrameText } from '../../scripts/render-lib/chrome/frame-text.js';

const REPO_ROOT = resolve(__dirname, '..', '..');
const texts = loadInterfaceTexts({
  localesDir: resolve(REPO_ROOT, 'src', 'browser', 'i18n', 'locales'),
  recordsDir: resolve(REPO_ROOT, 'i18n'),
});
const frameKeys = (lang: (typeof SUPPORTED_LANGUAGES)[number]): string[] =>
  [...texts.locales[lang].keys()].filter((k) => k.startsWith('frame.')).sort();

describe('frame interface texts', () => {
  it('uses the agreed plain English texts', () => {
    const en = texts.locales.en;
    expect(en.get('frame.skipLink')).toBe('Skip to content');
    expect(en.get('frame.menu.news')).toBe('News');
    expect(en.get('frame.menu.dashboards')).toBe('Dashboards');
    expect(en.get('frame.menu.learn')).toBe('Learn');
    expect(en.get('frame.menu.members')).toBe("Members' area");
    expect(en.get('frame.theme.label')).toBe('Dark theme');
    expect(en.get('frame.subscribe')).toBe('Subscribe');
    expect(en.get('frame.account')).toBe('Your account');
    expect(en.get('frame.footer.about')).toBe('About');
    expect(en.get('frame.footer.openData')).toBe('Open data');
    expect(en.get('frame.footer.accessibility')).toBe('Accessibility');
    expect(en.get('frame.footer.sourceCode')).toBe('Source code');
  });

  it('has every frame key, non-empty, in all 14 languages', () => {
    const english = frameKeys('en');
    expect(english.length).toBeGreaterThanOrEqual(18);
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(frameKeys(lang), lang).toEqual(english);
      for (const key of english) expect(texts.locales[lang].get(key)?.trim(), `${lang} ${key}`).toBeTruthy();
    }
  });

  it('has the tagline, non-empty, in all 14 languages (US1.4, FR2.2)', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(texts.locales[lang].get('frame.tagline')?.trim(), lang).toBeTruthy();
    }
  });

  it('uses the agreed English tagline', () => {
    expect(texts.locales.en.get('frame.tagline')).toBe("Sweden's parliament, explained. Open source.");
  });

  it('has the footer language-row label in all 14 languages (US1.5)', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(texts.locales[lang].get('frame.footer.languages')?.trim(), lang).toBeTruthy();
    }
  });

  it('ends every tagline with a full stop and keeps HTML out of it', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const tagline = texts.locales[lang].get('frame.tagline') ?? '';
      // A full stop: "." or, in Chinese and Japanese, the ideographic "。".
      expect(tagline, lang).toMatch(/[.。]$/u);
      expect(tagline, lang).not.toMatch(/[<>]|&[a-z#0-9]+;/i);
    }
  });

  it('fails the build naming the language when a locale lacks the tagline', () => {
    const en = JSON.parse(readFileSync(resolve(REPO_ROOT, 'src', 'browser', 'i18n', 'locales', 'en.json'), 'utf8')) as {
      frame: Record<string, unknown>;
    };
    expect(() => parseFrameText(en, 'en')).not.toThrow();
    const { tagline: _dropped, ...frameWithoutTagline } = en.frame;
    expect(() => parseFrameText({ ...en, frame: frameWithoutTagline }, 'de')).toThrow(/Locale "de".*frame\.tagline/);
  });

  it('English and Swedish frame texts pass the sentence-case and jargon checks', () => {
    const sentence = { sentenceCaseKeys: texts.rules.sentenceCaseKeys, allowed: texts.rules.allowedCapitalisedWords };
    const jargon = { checkedKeys: texts.rules.checkedKeys, terms: texts.jargon };
    for (const lang of ['en', 'sv'] as const) {
      expect(checkSentenceCase(texts.locales[lang], lang, sentence), lang).toEqual([]);
      expect(checkJargon(texts.locales[lang], lang, jargon), lang).toEqual([]);
    }
  });
});
