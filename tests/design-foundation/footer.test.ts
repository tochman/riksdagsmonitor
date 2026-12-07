/**
 * @file tests/design-foundation/footer.test.ts
 * @description The Direction A footer is the same on every page type and
 * holds About, Open data, Accessibility and Source code (AC1.1.3). It no
 * longer loads the old theme toggle script.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { buildFooterHtml, buildFrameFooter } from '../../scripts/render-lib/chrome/footer.js';
import { buildFrameHeader } from '../../scripts/render-lib/chrome/header.js';
import { LANGUAGE_INFO, SUPPORTED_LANGUAGES } from '../../src/browser/i18n/languages.js';
import type { ChromeOptions } from '../../scripts/render-lib/chrome/types.js';

const opts = (canonicalPath: string, lang: ChromeOptions['lang'] = 'en'): ChromeOptions => ({
  lang,
  title: 'T',
  description: 'd',
  canonicalPath,
});

/**
 * The footer's site links with the depth prefix removed, so pages at any
 * depth compare equal. The language row is left out: it links to each
 * page's own language versions (US1.5), so it differs from page to page.
 */
function links(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return Array.from(doc.querySelectorAll('footer[data-rm-frame="footer"] .rm-frame-footer-nav a')).map(
    (a) => `${a.textContent?.trim()} -> ${(a.getAttribute('href') ?? '').replace(/^(\.\.\/)+/, '')}`,
  );
}

const ARTICLE_ALTERNATES = { en: 'news/2026-04-24-x-en.html', sv: 'news/2026-04-24-x-sv.html' } as const;

function row(html: string): HTMLElement {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return doc.querySelector<HTMLElement>('footer[data-rm-frame="footer"] nav.rm-frame-languages')!;
}

describe('frame footer language row (US1.5, FR2.3)', () => {
  it('follows the footer links with 14 links, each by its own name with lang, hreflang and, for Arabic and Hebrew, dir="rtl"', () => {
    const doc = new DOMParser().parseFromString(buildFrameFooter({ lang: 'en', canonicalPath: 'index.html' }), 'text/html');
    const footer = doc.querySelector('footer[data-rm-frame="footer"]')!;
    const navs = Array.from(footer.querySelectorAll('nav'));
    expect(navs.map((n) => n.className)).toEqual(['rm-frame-footer-nav', 'rm-frame-languages']);
    const anchors = Array.from(navs[1]!.querySelectorAll('a'));
    expect(anchors.map((a) => a.textContent?.trim())).toEqual(SUPPORTED_LANGUAGES.map((l) => LANGUAGE_INFO[l].nativeName));
    for (const [i, lang] of SUPPORTED_LANGUAGES.entries()) {
      const a = anchors[i]!;
      expect(a.getAttribute('lang'), lang).toBe(LANGUAGE_INFO[lang].hreflang);
      expect(a.getAttribute('hreflang'), lang).toBe(LANGUAGE_INFO[lang].hreflang);
      expect(a.getAttribute('dir'), lang).toBe(lang === 'ar' || lang === 'he' ? 'rtl' : null);
    }
  });

  it('marks only the page language as current', () => {
    const en = Array.from(row(buildFrameFooter({ lang: 'en', canonicalPath: ARTICLE_ALTERNATES.en, alternates: ARTICLE_ALTERNATES })).querySelectorAll('[aria-current]'));
    expect(en.map((a) => [a.textContent?.trim(), a.getAttribute('aria-current')])).toEqual([['English', 'true']]);
    const sv = Array.from(row(buildFrameFooter({ lang: 'sv', canonicalPath: ARTICLE_ALTERNATES.sv, alternates: ARTICLE_ALTERNATES })).querySelectorAll('[aria-current]'));
    expect(sv.map((a) => a.textContent?.trim())).toEqual(['Svenska']);
  });

  it("links each language to the same page: the page's own Swedish file where one exists, else the English page with ?lang= (AC1.5.2)", () => {
    const href = (nav: HTMLElement, lang: string) => nav.querySelector(`a[hreflang="${lang}"]`)?.getAttribute('href');
    const article = row(buildFrameFooter({ lang: 'sv', canonicalPath: ARTICLE_ALTERNATES.sv, alternates: ARTICLE_ALTERNATES }));
    expect(href(article, 'en')).toBe('../news/2026-04-24-x-en.html');
    expect(href(article, 'sv')).toBe('../news/2026-04-24-x-sv.html');
    expect(href(article, 'de')).toBe('../news/2026-04-24-x-en.html?lang=de');
    expect(href(article, 'nb')).toBe('../news/2026-04-24-x-en.html?lang=no');
    const home = row(buildFrameFooter({ lang: 'en', canonicalPath: 'index.html' }));
    expect(href(home, 'en')).toBe('index.html');
    expect(href(home, 'sv')).toBe('index.html?lang=sv');
    expect(href(home, 'ar')).toBe('index.html?lang=ar');
  });

  it('is a nav labelled by frame.footer.languages', () => {
    const nav = row(buildFrameFooter({ lang: 'sv', canonicalPath: 'index.html' }));
    expect(nav.getAttribute('aria-label')).toBe('Språk');
    expect(nav.getAttribute('data-i18n-attr')).toBe('aria-label:frame.footer.languages');
  });

  it('keeps every FR5.1 hook on the frame', () => {
    const html = `${buildFrameHeader({ lang: 'en', canonicalPath: 'index.html' })}${buildFrameFooter({ lang: 'en', canonicalPath: 'index.html' })}`;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(Array.from(doc.querySelectorAll('[data-rm-frame]')).map((el) => el.getAttribute('data-rm-frame'))).toEqual(['header', 'footer']);
    for (const hook of ['data-rm-frame-item', 'data-rm-theme-switch', 'data-rm-account-link', 'data-rm-language-slot']) {
      expect(doc.querySelector(`[${hook}]`), hook).not.toBeNull();
    }
  });
});

describe('frame footer', () => {
  it('holds About, Open data, Privacy, Accessibility and Source code', () => {
    const doc = new DOMParser().parseFromString(buildFrameFooter({ lang: 'en', canonicalPath: 'index.html' }), 'text/html');
    const footer = doc.querySelector('footer[data-rm-frame="footer"]')!;
    expect(footer.getAttribute('role')).toBe('contentinfo');
    const labels = Array.from(footer.querySelectorAll('a')).map((a) => a.textContent?.trim());
    expect(labels).toEqual(expect.arrayContaining(['About', 'Open data', 'Privacy', 'Accessibility', 'Source code']));
    // U4: Open data and Privacy are the site's own pages (AC2.4.1, AC8.10.1).
    expect(footer.querySelector('a[data-i18n="frame.footer.openData"]')?.getAttribute('href')).toBe('open-data/index.html');
    expect(footer.querySelector('a[data-i18n="frame.footer.privacy"]')?.getAttribute('href')).toBe('privacy.html');
    expect(footer.querySelector('nav')?.getAttribute('aria-label')).toBe('Site information');
  });

  it('is the same on the homepage, news list, an article, a dashboard and the sitemap', () => {
    const pages = ['index.html', 'news/index.html', 'news/2026-04-24-propositions-en.html', 'dashboards/risk.html', 'sitemap.html'];
    const [first, ...rest] = pages.map((p) => links(buildFooterHtml(opts(p))));
    expect(first!.length).toBeGreaterThanOrEqual(4);
    for (const other of rest) expect(other).toEqual(first);
    for (const p of pages) expect(row(buildFooterHtml(opts(p))).querySelectorAll('a'), p).toHaveLength(14);
  });

  it('keeps the page closing and mermaid loader but no longer injects /js/theme-toggle.js', () => {
    const html = buildFooterHtml(opts('news/x-en.html'));
    expect(html.trimStart().startsWith('</main>')).toBe(true);
    expect(html).toContain("'/js/lib/mermaid-init.mjs'");
    expect(html).toContain("'/js/back-to-top.js'");
    expect(html).not.toContain('theme-toggle.js');
    expect(html.trimEnd().endsWith('</html>')).toBe(true);
  });
});
