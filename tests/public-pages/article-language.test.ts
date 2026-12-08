/**
 * @module Tests/PublicPages/ArticleLanguage
 * @description The language note on article pages (U4, US3.2: AC3.2.3):
 * when the interface language differs from the article's, a note in the
 * interface language says which language the article is in.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { initArticleLanguageNote } from '../../src/browser/news/article-language.js';

const MESSAGES: Record<string, Record<string, unknown>> = {
  ar: { news: { articleLanguageNote: { en: 'هذا المقال باللغة الإنجليزية.', sv: 'هذا المقال باللغة السويدية.' } } },
  de: { news: { articleLanguageNote: { en: 'Dieser Artikel ist auf Englisch.', sv: 'Dieser Artikel ist auf Schwedisch.' } } },
  sv: { news: { articleLanguageNote: { en: 'Den här artikeln är på engelska.', sv: 'Den här artikeln är på svenska.' } } },
};

function mountArticle(lang: string): HTMLElement {
  document.body.innerHTML = `<article lang="${lang}"><header><h1>Headline</h1>
    <p class="rm-article-language-note" data-rm-article-language-note="${lang}" role="note" hidden></p></header></article>`;
  return document.body;
}
const note = (): HTMLElement => document.querySelector<HTMLElement>('[data-rm-article-language-note]')!;

describe('initArticleLanguageNote', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('shows the Arabic note on an English article when the interface is Arabic', async () => {
    const root = mountArticle('en');
    const loadMessages = vi.fn(async (lang: string) => MESSAGES[lang] ?? {});
    expect(await initArticleLanguageNote({ root, interfaceLanguage: 'ar', loadMessages })).toBe(true);
    expect(note().hidden).toBe(false);
    expect(note().textContent).toBe('هذا المقال باللغة الإنجليزية.');
    expect(note().getAttribute('lang')).toBe('ar');
    expect(note().getAttribute('dir')).toBe('rtl');
    expect(loadMessages).toHaveBeenCalledWith('ar');
  });

  it('shows the note in Swedish on an English article, left to right', async () => {
    const root = mountArticle('en');
    await initArticleLanguageNote({ root, interfaceLanguage: 'sv', loadMessages: async (lang) => MESSAGES[lang] ?? {} });
    expect(note().textContent).toBe('Den här artikeln är på engelska.');
    expect(note().getAttribute('dir')).toBe('ltr');
  });

  it('shows no note when the interface matches the article, and loads nothing', async () => {
    const root = mountArticle('sv');
    const loadMessages = vi.fn(async () => MESSAGES.sv ?? {});
    expect(await initArticleLanguageNote({ root, interfaceLanguage: 'sv', loadMessages })).toBe(false);
    expect(note().hidden).toBe(true);
    expect(loadMessages).not.toHaveBeenCalled();
  });

  it('shows no note for an unknown interface language', async () => {
    const root = mountArticle('en');
    expect(await initArticleLanguageNote({ root, interfaceLanguage: 'xx', loadMessages: async () => MESSAGES.ar ?? {} })).toBe(false);
    expect(note().hidden).toBe(true);
  });

  it('shows no note when the locale has no text for it or cannot be loaded', async () => {
    const root = mountArticle('en');
    expect(await initArticleLanguageNote({ root, interfaceLanguage: 'fi', loadMessages: async () => ({}) })).toBe(false);
    expect(note().hidden).toBe(true);
    const warn = vi.fn();
    expect(await initArticleLanguageNote({ root, interfaceLanguage: 'de', loadMessages: async () => { throw new Error('offline'); }, warn })).toBe(false);
    expect(note().hidden).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('reads the interface language from the page when none is given, and warns on the console by default', async () => {
    const root = mountArticle('en');
    document.documentElement.setAttribute('data-rm-lang', 'de');
    try {
      expect(await initArticleLanguageNote({ root, loadMessages: async (lang) => MESSAGES[lang] ?? {} })).toBe(true);
      expect(note().textContent).toBe('Dieser Artikel ist auf Englisch.');
      note().hidden = true;
      const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      expect(await initArticleLanguageNote({ root, loadMessages: async () => { throw new Error('offline'); } })).toBe(false);
      expect(consoleWarn).toHaveBeenCalledTimes(1);
      consoleWarn.mockRestore();
    } finally {
      document.documentElement.removeAttribute('data-rm-lang');
    }
  });

  it('does nothing on a page without the note', async () => {
    document.body.innerHTML = '<main></main>';
    const loadMessages = vi.fn(async () => ({}));
    expect(await initArticleLanguageNote({ root: document.body, interfaceLanguage: 'ar', loadMessages })).toBe(false);
    expect(loadMessages).not.toHaveBeenCalled();
  });
});
