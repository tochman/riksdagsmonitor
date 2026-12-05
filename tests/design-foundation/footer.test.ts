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
import type { ChromeOptions } from '../../scripts/render-lib/chrome/types.js';

const opts = (canonicalPath: string, lang: ChromeOptions['lang'] = 'en'): ChromeOptions => ({
  lang,
  title: 'T',
  description: 'd',
  canonicalPath,
});

/** The footer's links with the depth prefix removed, so pages at any depth compare equal. */
function links(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return Array.from(doc.querySelectorAll('footer[data-rm-frame="footer"] a')).map(
    (a) => `${a.textContent?.trim()} -> ${(a.getAttribute('href') ?? '').replace(/^(\.\.\/)+/, '')}`,
  );
}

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
