/**
 * @module News/ArticleLanguage
 * @description The language note on article pages (NewsCatalogue, U4,
 * US3.2: AC3.2.3). Articles are written in English or Swedish. When the
 * reader's interface language differs from the article's, the hidden
 * `[data-rm-article-language-note]` paragraph the renderer writes is filled
 * with "This article is in English" (or Swedish) in the interface language,
 * from the `news.articleLanguageNote.*` keys. The article text itself stays
 * as written. An unknown interface language, a matching one, or a locale
 * without the text shows no note.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { currentLanguage, loadLocale } from '../i18n/index.js';
import { LANGUAGE_INFO, normalizeLanguage, type UiLanguage } from '../i18n/languages.js';

/** Dependencies, replaceable in tests. */
export interface ArticleLanguageNoteOptions {
  readonly root?: ParentNode;
  /** The reader's interface language; defaults to {@link currentLanguage}. */
  readonly interfaceLanguage?: string | null;
  /** Load a locale's messages; defaults to the site's locale files. */
  readonly loadMessages?: (lang: UiLanguage) => Promise<Record<string, unknown>>;
  /** Report a locale that failed to load; defaults to `console.warn`. */
  readonly warn?: (message: string, error: unknown) => void;
}

function noteText(messages: Record<string, unknown>, articleLang: string): string | null {
  const news = messages.news as Record<string, unknown> | undefined;
  const notes = news?.articleLanguageNote as Record<string, unknown> | undefined;
  const text = notes?.[articleLang];
  return typeof text === 'string' && text.trim() !== '' ? text : null;
}

/** Fill and show the note when it applies; resolves `true` when a note is shown. */
export async function initArticleLanguageNote(options: ArticleLanguageNoteOptions = {}): Promise<boolean> {
  const root = options.root ?? document;
  const note = root.querySelector<HTMLElement>('[data-rm-article-language-note]');
  if (!note) return false;
  const articleLang = note.dataset.rmArticleLanguageNote ?? '';
  const raw = options.interfaceLanguage === undefined ? currentLanguage() : options.interfaceLanguage;
  const lang = normalizeLanguage(raw);
  if (!lang || lang === articleLang) return false;

  let messages: Record<string, unknown>;
  try {
    messages = await (options.loadMessages ?? loadLocale)(lang);
  } catch (error: unknown) {
    (options.warn ?? ((message: string, e: unknown) => console.warn(message, e)))(`Article language note: the ${lang} texts could not be loaded`, error);
    return false;
  }
  const text = noteText(messages, articleLang);
  if (!text) return false;
  note.textContent = text;
  note.setAttribute('lang', LANGUAGE_INFO[lang].hreflang);
  note.setAttribute('dir', LANGUAGE_INFO[lang].dir);
  note.hidden = false;
  return true;
}
