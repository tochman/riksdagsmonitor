/**
 * @module I18n/Switcher
 * @description The header language picker. Choosing a language saves it and
 * reloads the page in that language (`?lang=xx`), which keeps every dashboard
 * simple: they read the language once at start-up.
 *
 * On an article (or another page that keeps its own language) it goes to the
 * same page in that language when one exists, otherwise to the news list
 * filtered to that language.
 *
 * @license Apache-2.0
 */

import {
  LANGUAGE_INFO,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  normalizeLanguage,
  type UiLanguage,
} from './languages.js';

const escapeAttr = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Markup for the picker. Pages that are built ahead of time embed this. */
export function renderLanguageSelect(current: UiLanguage, label = 'Choose language'): string {
  const options = SUPPORTED_LANGUAGES.map((lang) => {
    const info = LANGUAGE_INFO[lang];
    return `<option value="${lang}" lang="${info.hreflang}"${lang === current ? ' selected' : ''}>${info.nativeName}</option>`;
  }).join('');
  return `<select class="rm-language-select" data-rm-language-select aria-label="${escapeAttr(label)}" data-i18n-attr="aria-label:ui.language.select;title:ui.language.select" title="${escapeAttr(label)}">${options}</select>`;
}

export interface SwitchContext {
  readonly href: string;
  readonly lang: UiLanguage;
  /** `link[rel=alternate][hreflang]` targets by language. */
  readonly alternates: Partial<Record<UiLanguage, string>>;
  readonly isArticle: boolean;
}

/** Where to go when the visitor picks `lang`. */
export function languageSwitchTarget(ctx: SwitchContext): string {
  const url = new URL(ctx.href);
  if (ctx.isArticle) {
    const alternate = ctx.alternates[ctx.lang];
    if (alternate) {
      // Alternates carry the production address; stay on this site (mirror, preview, local).
      const target = new URL(alternate, url);
      return new URL(`${target.pathname}${target.search}${target.hash}`, url.origin).href;
    }
    const newsIndex = new URL(url.pathname.replace(/\/news\/[^/]*$/, '/news/index.html'), url);
    newsIndex.searchParams.set('lang', ctx.lang);
    return newsIndex.href;
  }
  url.searchParams.set('lang', ctx.lang);
  return url.href;
}

function readAlternates(doc: Document): Partial<Record<UiLanguage, string>> {
  const out: Partial<Record<UiLanguage, string>> = {};
  doc.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]').forEach((link) => {
    const lang = normalizeLanguage(link.getAttribute('hreflang'));
    if (lang && link.href) out[lang] = link.href;
  });
  return out;
}

/**
 * Wire every picker on the page (adding one to `[data-rm-language-slot]`
 * placeholders). `contentPage` is true on articles and other pages that keep
 * their own language.
 */
export function initLanguageSwitcher(doc: Document, current: UiLanguage, contentPage: boolean): void {
  doc.querySelectorAll<HTMLElement>('[data-rm-language-slot]').forEach((slot) => {
    if (!slot.querySelector('[data-rm-language-select]')) slot.innerHTML = renderLanguageSelect(current);
  });
  doc.querySelectorAll<HTMLSelectElement>('select[data-rm-language-select]').forEach((select) => {
    select.value = current;
    if (select.dataset.rmWired === 'true') return;
    select.dataset.rmWired = 'true';
    select.addEventListener('change', () => {
      const lang = normalizeLanguage(select.value);
      if (!lang) return;
      try { localStorage.setItem(LANGUAGE_STORAGE_KEY, lang); } catch { /* storage unavailable */ }
      window.location.assign(languageSwitchTarget({
        href: window.location.href,
        lang,
        alternates: readAlternates(doc),
        isArticle: contentPage,
      }));
    });
  });
}
