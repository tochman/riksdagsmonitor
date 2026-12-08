/**
 * The news list is one page (news/index.html) holding English and Swedish
 * articles. The browser shows the articles in the visitor's language and an
 * empty state for languages without articles.
 */
import { describe, expect, it } from 'vitest';

import { generateIndexHTML } from '../../../scripts/generate-news-indexes/template.js';
import type { NewsArticleMetadata } from '../../../scripts/generate-news-indexes/types.js';

const article = (lang: 'en' | 'sv', slug: string): NewsArticleMetadata => ({
  title: `${lang} title ${slug}`,
  description: `${lang} description`,
  date: '2026-06-10',
  type: 'analysis',
  slug: `${slug}-${lang}.html`,
  lang,
  topics: ['parliament'],
  tags: ['riksdag'],
  availableLanguages: ['en', 'sv'],
} as NewsArticleMetadata);

const html = generateIndexHTML([article('en', 'a'), article('sv', 'a'), article('en', 'b')]);

describe('single news list page', () => {
  it('embeds English and Swedish articles together', () => {
    expect(html).toContain('"slug": "a-en.html"');
    expect(html).toContain('"slug": "a-sv.html"');
    expect(html).toContain('"slug": "b-en.html"');
  });

  it('filters the list by the interface language in the browser', () => {
    expect(html).toContain("document.documentElement.getAttribute('data-rm-lang')");
    expect(html).toMatch(/const articles = ALL_ARTICLES\.filter\(/);
  });

  it('carries list labels for all 14 languages', () => {
    const m = html.match(/const UI_LABELS = (\{[\s\S]*?\});\n/);
    expect(m).not.toBeNull();
    const labels = JSON.parse(m![1]!) as Record<string, { loadMore: string }>;
    expect(Object.keys(labels)).toHaveLength(14);
    expect(labels.de!.loadMore).toBeTruthy();
  });

  it('has a translatable empty state that links to English and Swedish', () => {
    expect(html).toContain('id="no-articles"');
    expect(html).toContain('data-i18n="news.emptyLanguage.title"');
    expect(html).toContain('data-i18n="news.emptyLanguage.body"');
    expect(html).toMatch(/href="\?lang=en"><span data-i18n="news\.emptyLanguage\.showEnglish">[^<]+<\/span> <span[^>]*data-rm-lang-count="en">\(2\)<\/span>/);
    expect(html).toMatch(/href="\?lang=sv"><span data-i18n="news\.emptyLanguage\.showSwedish">[^<]+<\/span> <span[^>]*data-rm-lang-count="sv">\(1\)<\/span>/);
  });

  it('tags static labels for translation and loads the i18n entry', () => {
    expect(html).toMatch(/<h1 data-i18n="news\.title">/);
    expect(html).toContain('data-i18n="news.filters.kind"');
    expect(html).toContain('/src/browser/i18n-entry.ts');
  });

  it('keeps ?lang= when the filters rewrite the address', () => {
    expect(html).toContain("const keepLang = new URLSearchParams(window.location.search).get('lang');");
    expect(html).toContain("if (keepLang) params.set('lang', keepLang);");
  });

  it('no longer links to per-language news list files', () => {
    expect(html).not.toMatch(/news\/index_[a-z]{2}\.html/);
  });
});
