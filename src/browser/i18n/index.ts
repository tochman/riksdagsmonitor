/// <reference types="vite/client" />
/**
 * @module I18n
 * @description Browser translation layer built on i18next.
 *
 * Pages are written in English. Elements carry the key of their text:
 *  - `data-i18n="key"`: replace the element's text.
 *  - `data-i18n-html="key"`: replace its inline markup (sanitised; only
 *    simple inline tags survive, see {@link sanitizeInlineHtml}).
 *  - `data-i18n-attr="aria-label:key;title:key2"`: replace attributes.
 *
 * The language is set on `<html>` by the inline head script before this runs
 * (see {@link ./head-script.js}). Only English and the active language are
 * loaded; each locale is its own chunk.
 *
 * @license Apache-2.0
 */

import i18next, { type Resource, type TOptions } from 'i18next';

import {
  LANGUAGE_INFO,
  LANGUAGE_STORAGE_KEY,
  isUiLanguage,
  normalizeLanguage,
  resolveLanguage,
  type UiLanguage,
} from './languages.js';
import { initLanguageSwitcher } from './switcher.js';

type LocaleModule = { default: Record<string, unknown> };

const LOCALE_LOADERS = import.meta.glob<LocaleModule>('./locales/*.json');

/** A locale's messages, loaded as its own chunk. */
export async function loadLocale(lang: UiLanguage): Promise<Record<string, unknown>> {
  const loader = LOCALE_LOADERS[`./locales/${lang}.json`];
  if (!loader) throw new Error(`No locale file for "${lang}"`);
  return (await loader()).default;
}

/** The language picked by the head script, or resolved now if it did not run. */
export function currentLanguage(): UiLanguage {
  const fromHtml = normalizeLanguage(document.documentElement.getAttribute('data-rm-lang'));
  if (fromHtml) return fromHtml;
  let stored: string | null = null;
  try { stored = localStorage.getItem(LANGUAGE_STORAGE_KEY); } catch { /* storage unavailable */ }
  return resolveLanguage({
    search: window.location.search,
    stored,
    browser: navigator.languages ?? [navigator.language],
  });
}

export interface InitOptions {
  /** Language to use; defaults to {@link currentLanguage}. */
  readonly language?: UiLanguage;
  /** Translate the document and wire the switcher. Default `true`. */
  readonly applyToDocument?: boolean;
  /** Inline resources (tests); skips loading the locale files. */
  readonly resources?: Readonly<Record<string, Record<string, unknown>>>;
}

/** Load translations, translate the page and wire the language switcher. */
export async function initI18n(options: InitOptions = {}): Promise<UiLanguage> {
  // Pages translated in the browser carry `data-rm-lang` from the head
  // script. Articles and other static pages don't: they keep their own
  // language and only get the picker.
  const contentPage = !document.documentElement.hasAttribute('data-rm-lang') && !options.language;
  if (contentPage && (options.applyToDocument ?? true)) {
    const lang = normalizeLanguage(document.documentElement.lang) ?? 'en';
    initLanguageSwitcher(document, lang, true);
    return lang;
  }
  const lang = options.language ?? currentLanguage();
  const resources: Resource = {};
  if (options.resources) {
    for (const [code, translation] of Object.entries(options.resources)) resources[code] = { translation };
  } else {
    const [en, active] = await Promise.all([loadLocale('en'), lang === 'en' ? Promise.resolve(null) : loadLocale(lang)]);
    resources.en = { translation: en };
    if (active) resources[lang] = { translation: active };
  }

  await i18next.init({
    lng: lang,
    fallbackLng: 'en',
    resources,
    interpolation: { escapeValue: false },
    returnNull: false,
    initAsync: false,
  });

  if (options.applyToDocument ?? true) {
    setDocumentLanguage(lang);
    initLanguageSwitcher(document, lang, false);
    if (lang !== 'en') {
      applyTranslations(document);
      translateSharedChrome(document);
    }
    document.documentElement.classList.remove('rm-i18n-pending');
  }
  return lang;
}

/** Translate a key in the active language (English fallback). */
export function t(key: string, options?: TOptions): string {
  return String(i18next.t(key, options ?? {}));
}

/** Whether the active language (or English) has this key. */
export function hasKey(key: string): boolean {
  return i18next.exists(key);
}

function setDocumentLanguage(lang: UiLanguage): void {
  const info = LANGUAGE_INFO[lang];
  const html = document.documentElement;
  html.lang = info.hreflang;
  html.dir = info.dir;
  html.setAttribute('data-rm-lang', lang);
}

/** Translate every tagged element under `root`. Missing keys leave the English text. */
export function applyTranslations(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key && i18next.exists(key)) el.textContent = t(key);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    const key = el.getAttribute('data-i18n-html');
    if (key && i18next.exists(key)) el.innerHTML = sanitizeInlineHtml(t(key));
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-attr]').forEach((el) => {
    for (const pair of (el.getAttribute('data-i18n-attr') ?? '').split(';')) {
      const idx = pair.indexOf(':');
      if (idx < 1) continue;
      const attr = pair.slice(0, idx).trim();
      const key = pair.slice(idx + 1).trim();
      if (ALLOWED_TRANSLATED_ATTRS.has(attr) && i18next.exists(key)) el.setAttribute(attr, t(key));
    }
  });
}

/** Regions built by the shared header/footer builders. */
const SHARED_CHROME_SELECTOR = 'header, footer, .skip-link, .rm-site-header, .rm-site-subnav, .site-footer';
const CHROME_NAMESPACES = ['chrome', 'site'] as const;
const CHROME_ATTRS = ['aria-label', 'title'] as const;

function englishChromeIndex(): Map<string, string> {
  const index = new Map<string, string>();
  const bundle = (i18next.getResourceBundle('en', 'translation') ?? {}) as Record<string, unknown>;
  for (const ns of CHROME_NAMESPACES) {
    const strings = bundle[ns];
    if (!strings || typeof strings !== 'object') continue;
    for (const [key, value] of Object.entries(strings as Record<string, unknown>)) {
      if (typeof value === 'string' && value.trim() && !index.has(value.trim())) index.set(value.trim(), `${ns}.${key}`);
    }
  }
  return index;
}

/**
 * Translate the shared header, footer and skip link. Their builders write
 * English text without keys, so text nodes and labels are matched against
 * the English strings of the `chrome` and `site` namespaces.
 */
export function translateSharedChrome(root: ParentNode): void {
  const index = englishChromeIndex();
  if (index.size === 0) return;
  const lookup = (english: string): string | null => {
    const key = index.get(english);
    if (!key) return null;
    const value = t(key);
    return value && value !== key ? value : null;
  };
  /** Whole text, or the text after a leading emoji/symbol prefix ("👤 Politicians"). */
  const translate = (text: string): string | null => {
    const trimmed = text.trim();
    const whole = lookup(trimmed);
    if (whole) return whole;
    const m = trimmed.match(/^([^\p{L}\p{N}]+)(\p{L}.*)$/u);
    const rest = m ? lookup(m[2]!) : null;
    return m && rest ? `${m[1]}${rest}` : null;
  };
  root.querySelectorAll<HTMLElement>(SHARED_CHROME_SELECTOR).forEach((region) => {
    if (region.parentElement?.closest(SHARED_CHROME_SELECTOR)) return;
    const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
    for (const node of nodes) {
      if (node.parentElement?.closest('[data-i18n], [data-i18n-html], script, style, select')) continue;
      const value = node.nodeValue ?? '';
      const translated = translate(value);
      if (translated) node.nodeValue = value.replace(value.trim(), translated);
    }
    for (const el of [region, ...Array.from(region.querySelectorAll<HTMLElement>('[aria-label], [title]'))]) {
      for (const attr of CHROME_ATTRS) {
        const value = el.getAttribute(attr);
        const translated = value ? translate(value) : null;
        if (translated) el.setAttribute(attr, translated);
      }
    }
  });
}

const ALLOWED_TRANSLATED_ATTRS = new Set(['aria-label', 'title', 'placeholder', 'alt', 'content']);

const INLINE_TAGS = new Set(['A', 'STRONG', 'EM', 'B', 'I', 'SPAN', 'CODE', 'ABBR', 'SMALL', 'TIME', 'BR', 'SUP', 'SUB', 'MARK', 'KBD', 'BDI']);
const INLINE_ATTRS = new Set(['class', 'href', 'title', 'aria-hidden', 'aria-label', 'lang', 'dir', 'datetime', 'target', 'rel', 'hreflang']);

function isSafeHref(value: string): boolean {
  const v = value.trim().toLowerCase();
  return !/^[a-z][a-z0-9+.-]*:/.test(v) || v.startsWith('http:') || v.startsWith('https:') || v.startsWith('mailto:');
}

/**
 * Keep only simple inline markup: allow-listed tags and attributes, safe
 * links. Other elements are unwrapped (their text is kept); scripts, styles
 * and embedded content are dropped with their content.
 */
export function sanitizeInlineHtml(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;
  const clean = (parent: ParentNode): void => {
    for (const node of Array.from(parent.childNodes)) {
      if (node.nodeType === Node.COMMENT_NODE) { node.remove(); continue; }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const el = node as Element;
      if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'IMG', 'SVG', 'TEMPLATE', 'NOSCRIPT'].includes(el.tagName.toUpperCase())) { el.remove(); continue; }
      clean(el);
      if (!INLINE_TAGS.has(el.tagName.toUpperCase())) { el.replaceWith(...Array.from(el.childNodes)); continue; }
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        if (!INLINE_ATTRS.has(name) || (name === 'href' && !isSafeHref(attr.value))) el.removeAttribute(attr.name);
      }
    }
  };
  clean(template.content);
  return template.innerHTML;
}

export { isUiLanguage };
