/**
 * Chrome i18n completeness — hero / header-tagline keys.
 *
 * Guards against the regression where hard-coded English strings leak
 * into translated chrome (the bug fixed in PR "UI/UX, multi-language &
 * dark/light theme overhaul"). For every supported language:
 *
 *   1. Every new ChromeStrings key has a defined, non-empty value.
 *   2. Non-English values must NOT equal the English value (translations
 *      must actually be translated). Brand names ("Riksdagsmonitor",
 *      "Apache-2.0", "ISO 27001") are exempt because they're proper
 *      nouns / standards we keep in English by editorial convention.
 *   3. `chrome.ts` renders the localized header tagline (no English
 *      leak in non-English variants).
 */

import { describe, expect, it } from 'vitest';

import { CHROME_I18N, chromeStrings } from '../scripts/render-lib/chrome-i18n.js';
import { buildChrome } from '../scripts/render-lib/chrome.js';
import type { Language } from '../scripts/types/language.js';

const LANGUAGES = Object.keys(CHROME_I18N) as Language[];

const NEW_HERO_KEYS = [
  'headerTagline',
  'heroSubtitle',
  'heroTagline',
  'electionCountdownLabel',
  'electionDateLong',
  'heroStatPoliticians',
  'heroStatBallots',
  'heroStatDocuments',
  'heroStatBills',
  'heroStatDecisions',
] as const;

describe('chrome-i18n — hero & header-tagline keys', () => {
  it('defines every new key for every supported language', () => {
    for (const lang of LANGUAGES) {
      const cs = chromeStrings(lang);
      for (const key of NEW_HERO_KEYS) {
        const value = cs[key];
        expect(value, `${lang}.${key} should be a non-empty string`).toBeTypeOf('string');
        expect(value.trim().length, `${lang}.${key} must not be empty`).toBeGreaterThan(0);
      }
    }
  });

  it('translates non-English values (no copy-paste of English strings)', () => {
    const en = chromeStrings('en');
    for (const lang of LANGUAGES.filter((l) => l !== 'en')) {
      const cs = chromeStrings(lang);
      for (const key of NEW_HERO_KEYS) {
        // Editorial decision: brand+standard tokens stay in English.
        // Headline keys ("Riksdagsmonitor", "Apache-2.0") may legitimately
        // overlap. We only flag the *whole string* matching English.
        expect(
          cs[key],
          `${lang}.${key} should differ from English ("${en[key]}")`,
        ).not.toEqual(en[key]);
      }
    }
  });
});

describe('chrome.ts — header texts reflect language', () => {
  it('renders Swedish frame texts and no tagline for sv chrome', () => {
    const chrome = buildChrome({
      lang: 'sv',
      title: 'T',
      description: 'd',
      canonicalPath: 'news/x-sv.html',
    });
    // Direction A drops the tagline ("intelligence" wording, AC7.1.2).
    expect(chrome.headerHtml).not.toContain('class="rm-logo-tagline"');
    expect(chrome.headerHtml).not.toMatch(/Svensk parlamentarisk underrättelse/);
    expect(chrome.headerHtml).toContain('>Hoppa till innehållet</a>');
    expect(chrome.headerHtml).not.toContain('>Skip to content</a>');
  });

  it('renders English frame texts for en chrome', () => {
    const chrome = buildChrome({
      lang: 'en',
      title: 'T',
      description: 'd',
      canonicalPath: 'news/x-en.html',
    });
    expect(chrome.headerHtml).not.toMatch(/Swedish parliamentary intelligence/);
    expect(chrome.headerHtml).toContain('>Skip to content</a>');
  });
});

const NEW_CTA_KEYS = [
  'politicalIntelligenceLabel',
  'politicalIntelligenceTitle',
  'linkEuParliamentMonitor',
  'linkHack23Blog',
] as const;

describe('chrome-i18n — Political Intelligence CTA & ecosystem keys', () => {
  it('defines every new CTA/ecosystem key for every supported language', () => {
    for (const lang of LANGUAGES) {
      const cs = chromeStrings(lang);
      for (const key of NEW_CTA_KEYS) {
        const value = cs[key];
        expect(value, `${lang}.${key} should be a non-empty string`).toBeTypeOf('string');
        expect(value, `${lang}.${key} must not be empty`).toMatch(/\S/);
      }
    }
  });

  it('translates non-English CTA/ecosystem values (differ from English)', () => {
    const en = chromeStrings('en');
    for (const lang of LANGUAGES.filter((l) => l !== 'en')) {
      const cs = chromeStrings(lang);
      for (const key of NEW_CTA_KEYS) {
        expect(
          cs[key],
          `${lang}.${key} should differ from English ("${en[key]}")`,
        ).not.toEqual(en[key]);
      }
    }
  });

  // Direction A (U2): the header keeps only News, Dashboards and Learn, and
  // the footer only About, Open data, Accessibility, Site map and Source code.
  it('no longer renders the Political Intelligence CTA in the header', () => {
    const en = chromeStrings('en');
    const chrome = buildChrome({
      lang: 'en',
      title: 'T',
      description: 'd',
      canonicalPath: 'index.html',
    });
    expect(chrome.headerHtml).not.toContain('rm-header-cta-pi');
    expect(chrome.headerHtml).not.toContain(en.politicalIntelligenceLabel);
  });

  it('no longer lists the ecosystem links (EU Parliament Monitor, Hack23 blog) in the footer', () => {
    const chrome = buildChrome({
      lang: 'en',
      title: 'T',
      description: 'd',
      canonicalPath: 'index.html',
    });
    expect(chrome.footerHtml).not.toContain('euparliamentmonitor.com');
    expect(chrome.footerHtml).not.toContain('www.hack23.com/blog.html');
  });

  it('renders no Political Intelligence CTA on Swedish pages either', () => {
    const sv = chromeStrings('sv');
    const chrome = buildChrome({
      lang: 'sv',
      title: 'T',
      description: 'd',
      canonicalPath: 'index_sv.html',
    });
    expect(chrome.headerHtml).not.toContain('rm-header-cta-pi');
    expect(chrome.headerHtml).not.toContain(sv.politicalIntelligenceLabel);
  });
});
