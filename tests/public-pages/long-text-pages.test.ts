/**
 * @module Tests/PublicPages/LongTextPages
 * @description The political-intelligence and sitemap pages use the
 * long-text layout (U4, US6.1: AC6.1.1).
 */
import { describe, it, expect } from 'vitest';

import { generatePoliticalIntelligenceHtml } from '../../scripts/political-intelligence/render/page.js';
import { generateSitemapHtml } from '../../scripts/sitemap-html/render/page.js';

const PAGES: Record<string, string> = {
  'political intelligence': generatePoliticalIntelligenceHtml('en'),
  sitemap: generateSitemapHtml('en', new Map()),
};

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe.each(Object.entries(PAGES))('the %s page', (_name, html) => {
  it('has one h1 and a contents list linking to every section', () => {
    const doc = parse(html);
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    const toc = doc.querySelector('nav.rm-toc')!;
    expect(toc).not.toBeNull();
    const targets = [...toc.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')!.slice(1));
    const sections = [...doc.querySelectorAll('main section[id], .rm-page section[id]')].map((s) => s.id);
    expect(sections.length).toBeGreaterThan(2);
    expect(new Set(targets)).toEqual(new Set(sections));
  });

  it('puts its content in the long-text column, with no inline styles or own widths', () => {
    const doc = parse(html);
    expect(doc.querySelector('.rm-page.rm-page--long-text h1')).not.toBeNull();
    expect(doc.querySelectorAll('main [style], .rm-page [style]')).toHaveLength(0);
    const ownStyles = [...doc.querySelectorAll('style')].map((s) => s.textContent ?? '').join('\n');
    expect(ownStyles).not.toMatch(/max-width:\s*[\d.]+(px|rem|em|ch|%)\s*[;}]/);
  });
});
