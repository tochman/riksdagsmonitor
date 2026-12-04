/**
 * @module Tests/StaticPagesSeoHead
 * @category Intelligence Operations / Tests
 * @name Static-page SEO `<head>` enhancer — politician/dashboard/home regression
 *
 * @description
 * Unit tests for `scripts/static-pages-seo-head.ts`.
 *
 * Live regression case before the 2026-05 fix:
 *
 *   politician-dashboard_de.html →
 *   <meta name="keywords"
 *     content="politician analytics, MP productivity, career trajectory,
 *              riksdag politicians, Swedish parliament, …">
 *   (no Twitter Card, no JSON-LD, og:locale="en_US")
 *
 * All 14 `politician-dashboard*` files shipped the same English-only
 * keyword string; the German page told search engines its target
 * audience was English-speaking. After this module: localized 7-token
 * keyword sets per language, full Twitter Card, og:locale matrix, and
 * JSON-LD with Speakable for voice assistants.
 *
 * @author Hack23 AB (Infrastructure Team)
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import {
  buildStaticPageKeywords,
  buildStaticPageOgLocaleBlock,
  buildStaticPageTwitterCardBlock,
  buildStaticPageJsonLd,
  enhanceStaticPageHead,
  type StaticPageFamily,
} from '../scripts/static-pages-seo-head.js';
import type { Language } from '../scripts/types/language.js';

const ALL_LANGS: readonly Language[] = [
  'en', 'sv',
];
const FAMILIES: readonly StaticPageFamily[] = ['home', 'dashboard', 'politician'];

describe('buildStaticPageKeywords — per family × language matrix', () => {
  it.each(FAMILIES)('returns a 7-token native keyword string for every language (family=%s)', (family) => {
    for (const lang of ALL_LANGS) {
      const out = buildStaticPageKeywords(family, lang);
      const tokens = out.split(',').map((s) => s.trim()).filter(Boolean);
      expect(tokens.length).toBe(7);
    }
  });

  it('returns DISTINCT keyword strings across languages for the same family', () => {
    for (const family of FAMILIES) {
      const strings = new Set(ALL_LANGS.map((lang) => buildStaticPageKeywords(family, lang)));
      // Swedish must not reuse the English keyword string.
      expect(strings.size).toBe(ALL_LANGS.length);
    }
  });

  it('keeps the platform brand "Riksdagsmonitor" in every home-family entry (proper noun)', () => {
    // Only the `home` family carries the brand in its keyword list —
    // dashboard / politician keyword lists are functional (analytics,
    // productivity, voting patterns) and reference the Swedish
    // parliament directly rather than the brand. The brand is still
    // present in the `<title>` of every dashboard/politician page.
    for (const lang of ALL_LANGS) {
      expect(buildStaticPageKeywords('home', lang)).toContain('Riksdagsmonitor');
    }
  });

  it('keeps the acronym "OSINT" in every home-family entry (international term)', () => {
    for (const lang of ALL_LANGS) {
      expect(buildStaticPageKeywords('home', lang)).toContain('OSINT');
    }
  });
});

describe('buildStaticPageOgLocaleBlock', () => {
  it('emits one og:locale for the page and one og:locale:alternate sibling', () => {
    const out = buildStaticPageOgLocaleBlock('sv');
    expect((out.match(/og:locale"/g) ?? []).length).toBe(1);
    expect((out.match(/og:locale:alternate/g) ?? []).length).toBe(1);
  });

  it('uses the canonical territory code for each language', () => {
    expect(buildStaticPageOgLocaleBlock('sv')).toContain('property="og:locale" content="sv_SE"');
    expect(buildStaticPageOgLocaleBlock('en')).toContain('property="og:locale" content="en_US"');
  });
});

describe('buildStaticPageTwitterCardBlock', () => {
  it('emits a complete summary_large_image Twitter Card', () => {
    const out = buildStaticPageTwitterCardBlock({
      title: 'Politikerkarriere- und Produktivitätsanalyse',
      description: 'Umfassende Analyse.',
      canonicalUrl: 'https://riksdagsmonitor.com/politician-dashboard_de.html',
      imageUrl: 'https://riksdagsmonitor.com/images/og-image.webp',
    });
    expect(out).toContain('twitter:card" content="summary_large_image"');
    expect(out).toContain('twitter:title" content="Politikerkarriere- und Produktivitätsanalyse"');
    expect(out).toContain('twitter:description" content="Umfassende Analyse."');
    expect(out).toContain('twitter:image" content="https://riksdagsmonitor.com/images/og-image.webp"');
    expect(out).toContain('twitter:site" content="@riksdagsmonitor"');
    expect(out).toContain('twitter:creator" content="@jamessorling"');
  });

  it('HTML-escapes special characters in title / description', () => {
    const out = buildStaticPageTwitterCardBlock({
      title: 'Quote "inside" & angle <bracket>',
      description: "Apostrophe's matter",
      canonicalUrl: 'https://riksdagsmonitor.com/',
      imageUrl: 'https://riksdagsmonitor.com/x.webp',
    });
    expect(out).toContain('&quot;inside&quot;');
    expect(out).toContain('&amp;');
    expect(out).toContain('&lt;bracket&gt;');
    expect(out).toContain('Apostrophe&#39;s');
    expect(out).not.toContain('Apostrophe\'s');
  });
});

describe('buildStaticPageJsonLd', () => {

  it('emits a single-item BreadcrumbList for the home family (EN home URL)', () => {
    const out = buildStaticPageJsonLd({
      title: 'Riksdagsmonitor',
      description: 'Z',
      canonicalUrl: 'https://riksdagsmonitor.com/',
      lang: 'en',
      family: 'home',
    });
    const jsonText = out.replace(/^<script[^>]*>\s*/i, '').replace(/\s*<\/script>$/i, '');
    const parsed = JSON.parse(jsonText);
    const breadcrumb = parsed['@graph'].find(
      (node: { '@type': string }) => node['@type'] === 'BreadcrumbList',
    );
    expect(breadcrumb.itemListElement).toHaveLength(1);
    expect(breadcrumb.itemListElement[0].name).toBe('Home');
    expect(breadcrumb.itemListElement[0].item).toBe('https://riksdagsmonitor.com/');
  });
});

describe('enhanceStaticPageHead — every family × every language smoke test', () => {
  it.each(FAMILIES)('rewrites keywords for every language (family=%s)', (family) => {
    for (const lang of ALL_LANGS) {
      const langAttr = lang === 'en' ? '' : ` lang="${lang}"`;
      const html = `<!DOCTYPE html>
<html${langAttr}>
<head>
<title>Test page</title>
<meta name="description" content="Test description">
<link rel="canonical" href="https://riksdagsmonitor.com/test.html">
<meta name="keywords" content="seed">
<meta property="og:image" content="https://riksdagsmonitor.com/x.webp">
</head>
<body><h1>Test</h1></body>
</html>`;
      const enhanced = enhanceStaticPageHead({ html, lang, family });
      // Localized keyword string must be present
      expect(enhanced).toContain(buildStaticPageKeywords(family, lang));
      // Original seed must be gone
      expect(enhanced).not.toContain('content="seed"');
      // Twitter Card present
      expect(enhanced).toMatch(/twitter:card"\s+content="summary_large_image"/);
      // JSON-LD present
      expect(enhanced).toContain('<script type="application/ld+json">');
    }
  });
});
