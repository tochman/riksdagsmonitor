/**
 * Tests for the browser i18n layer (src/browser/i18n/): language resolution,
 * translation of tagged elements, inline-HTML sanitising and the language
 * switcher's navigation target.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

import {
  CONTENT_LANGUAGES,
  LANGUAGE_INFO,
  SUPPORTED_LANGUAGES,
  normalizeLanguage,
  resolveLanguage,
} from '../src/browser/i18n/languages.js';
import { applyTranslations, initI18n, sanitizeInlineHtml, t } from '../src/browser/i18n/index.js';
import { languageSwitchTarget, renderLanguageSelect } from '../src/browser/i18n/switcher.js';
import { LANGUAGE_HEAD_SCRIPT } from '../src/browser/i18n/head-script.js';

const LOCALES_DIR = path.join(__dirname, '..', 'src', 'browser', 'i18n', 'locales');

describe('languages', () => {
  it('supports 14 interface languages and 2 content languages', () => {
    expect(SUPPORTED_LANGUAGES).toHaveLength(14);
    expect([...CONTENT_LANGUAGES]).toEqual(['en', 'sv']);
    expect(LANGUAGE_INFO.ar.dir).toBe('rtl');
    expect(LANGUAGE_INFO.sv.nativeName).toBe('Svenska');
  });

  it('normalises regional and Norwegian variants', () => {
    expect(normalizeLanguage('sv-SE')).toBe('sv');
    expect(normalizeLanguage('nb')).toBe('no');
    expect(normalizeLanguage('nn-NO')).toBe('no');
    expect(normalizeLanguage('zh-Hant-TW')).toBe('zh');
    expect(normalizeLanguage('xx')).toBeNull();
    expect(normalizeLanguage('')).toBeNull();
  });

  it('prefers ?lang=, then the saved choice, then the browser language', () => {
    expect(resolveLanguage({ search: '?lang=de', stored: 'sv', browser: ['fr'] })).toBe('de');
    expect(resolveLanguage({ search: '', stored: 'sv', browser: ['fr'] })).toBe('sv');
    expect(resolveLanguage({ search: '', stored: null, browser: ['pt-BR', 'fr-CA'] })).toBe('fr');
    expect(resolveLanguage({ search: '?lang=bogus', stored: 'bogus', browser: ['pt'] })).toBe('en');
  });
});

describe('locale files', () => {
  const read = (lang: string): Record<string, unknown> =>
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, `${lang}.json`), 'utf8')) as Record<string, unknown>;
  const flatten = (o: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(o).flatMap(([k, v]) =>
      v && typeof v === 'object' ? flatten(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`]);

  it('has one file per supported language', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(fs.existsSync(path.join(LOCALES_DIR, `${lang}.json`)), lang).toBe(true);
    }
  });

  it('every language defines every English key', () => {
    const enKeys = flatten(read('en'));
    expect(enKeys.length).toBeGreaterThan(400);
    for (const lang of SUPPORTED_LANGUAGES) {
      const keys = new Set(flatten(read(lang)));
      const missing = enKeys.filter((k) => !keys.has(k));
      expect(missing, `${lang} is missing keys`).toEqual([]);
    }
  });

  it('defines the switcher and empty-state strings', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const o = read(lang) as { ui: { language: { select: string } }; news: { emptyLanguage: { title: string } } };
      expect(o.ui.language.select, lang).toBeTruthy();
      expect(o.news.emptyLanguage.title, lang).toBeTruthy();
    }
  });
});

describe('sanitizeInlineHtml', () => {
  it('keeps allowed inline markup', () => {
    expect(sanitizeInlineHtml('<strong>Score:</strong> 72%')).toBe('<strong>Score:</strong> 72%');
    expect(sanitizeInlineHtml('<a href="/news/">News</a>')).toBe('<a href="/news/">News</a>');
  });

  it('removes scripts, event handlers and javascript: links', () => {
    const out = sanitizeInlineHtml('<img src=x onerror="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)" onclick="x()">Go</a>');
    expect(out).not.toMatch(/onerror|onclick|<script|javascript:|<img/i);
    expect(out).toContain('Go');
  });

  it('unwraps disallowed tags but keeps their text', () => {
    expect(sanitizeInlineHtml('<div><em>Hi</em> there</div>')).toBe('<em>Hi</em> there');
  });
});

describe('applyTranslations', () => {
  beforeEach(async () => {
    document.documentElement.lang = 'de';
    await initI18n({ language: 'de', applyToDocument: false, resources: {
      en: { a: { title: 'Title', html: '<strong>Bold</strong> text', label: 'Back' } },
      de: { a: { title: 'Titel', html: '<strong>Fett</strong> Text', label: 'Zurück' } },
    } });
  });
  afterEach(() => { document.body.innerHTML = ''; });

  it('translates text, inline HTML and attributes', () => {
    document.body.innerHTML = `
      <h2 data-i18n="a.title">Title</h2>
      <p data-i18n-html="a.html"><strong>Bold</strong> text</p>
      <a href="/" data-i18n-attr="aria-label:a.label;title:a.label" aria-label="Back" title="Back">←</a>`;
    applyTranslations(document);
    expect(document.querySelector('h2')!.textContent).toBe('Titel');
    expect(document.querySelector('p')!.innerHTML).toBe('<strong>Fett</strong> Text');
    const a = document.querySelector('a')!;
    expect(a.getAttribute('aria-label')).toBe('Zurück');
    expect(a.getAttribute('title')).toBe('Zurück');
  });

  it('translates the data-label of a ruled-table cell, so stacked phone rows read in the language (US-0405 U8)', () => {
    document.body.innerHTML = '<table><tr><td data-label="Back" data-i18n-attr="data-label:a.label">1</td><td data-label="x" data-i18n-attr="data-foo:a.label">2</td></tr></table>';
    applyTranslations(document);
    const [cell, other] = [...document.querySelectorAll('td')];
    expect(cell!.getAttribute('data-label')).toBe('Zurück');
    expect(other!.hasAttribute('data-foo')).toBe(false);
  });

  it('leaves the English source text when a key is missing', () => {
    document.body.innerHTML = '<h2 data-i18n="a.nope">Original</h2>';
    applyTranslations(document);
    expect(document.querySelector('h2')!.textContent).toBe('Original');
  });

  it('exposes t() with English fallback', () => {
    expect(t('a.title')).toBe('Titel');
    expect(t('a.nope', { defaultValue: 'Fallback' })).toBe('Fallback');
  });
});

describe('language switcher', () => {
  it('renders all 14 languages with the current one selected', () => {
    const html = renderLanguageSelect('sv');
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const options = doc.querySelectorAll('option');
    expect(options).toHaveLength(14);
    expect(doc.querySelector('option[selected]')!.getAttribute('value')).toBe('sv');
    expect(doc.querySelector('select')!.getAttribute('data-i18n-attr')).toContain('ui.language.select');
  });

  it('adds ?lang= to the current page', () => {
    expect(languageSwitchTarget({ href: 'https://example.org/dashboards/parties.html?x=1#top', lang: 'de', alternates: {}, isArticle: false }))
      .toBe('https://example.org/dashboards/parties.html?x=1&lang=de#top');
  });

  it('goes to the article in that language when one exists', () => {
    expect(languageSwitchTarget({
      href: 'https://example.org/news/2026-05-15-x-en.html', lang: 'sv',
      alternates: { sv: 'https://example.org/news/2026-05-15-x-sv.html' }, isArticle: true,
    })).toBe('https://example.org/news/2026-05-15-x-sv.html');
  });

  it('stays on the current site when the alternate uses the production address', () => {
    expect(languageSwitchTarget({
      href: 'http://localhost:8080/news/2026-05-15-x-en.html', lang: 'sv',
      alternates: { sv: 'https://riksdagsmonitor.com/news/2026-05-15-x-sv.html' }, isArticle: true,
    })).toBe('http://localhost:8080/news/2026-05-15-x-sv.html');
  });

  it('goes to the filtered news list from an article with no translation', () => {
    expect(languageSwitchTarget({
      href: 'https://example.org/news/2026-05-15-x-en.html', lang: 'ja', alternates: {}, isArticle: true,
    })).toBe('https://example.org/news/index.html?lang=ja');
  });
});

describe('head script', () => {
  it('sets <html lang> and dir from the resolved language', () => {
    window.history.replaceState(null, '', '/?lang=ar');
    new Function(LANGUAGE_HEAD_SCRIPT)();
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    window.history.replaceState(null, '', '/');
  });
});

describe('translateSharedChrome', () => {
  beforeEach(async () => {
    await initI18n({ language: 'de', applyToDocument: false, resources: {
      en: { chrome: { news: 'News', skipToMain: 'Skip to main content', themeAria: 'Switch theme', politicians: 'Politicians' }, site: { home: 'Home' } },
      de: { chrome: { news: 'Nachrichten', skipToMain: 'Zum Hauptinhalt springen', themeAria: 'Design wechseln', politicians: 'Politiker' }, site: { home: 'Startseite' } },
    } });
  });
  afterEach(() => { document.body.innerHTML = ''; });

  it('translates header and footer text and attributes that match English strings', async () => {
    const { translateSharedChrome } = await import('../src/browser/i18n/index.js');
    document.body.innerHTML = `
      <a class="skip-link" href="#main">Skip to main content</a>
      <header><nav><a href="/">Home</a> <a href="/news/"><span aria-hidden="true">📰</span> News</a></nav>
        <button aria-label="Switch theme" title="Switch theme">🌓</button></header>
      <main><h2>News</h2><p data-i18n="x">Home</p></main>
      <footer><a href="/news/">News</a></footer>`;
    translateSharedChrome(document);
    expect(document.querySelector('.skip-link')!.textContent).toBe('Zum Hauptinhalt springen');
    expect(document.querySelector('header nav a')!.textContent).toBe('Startseite');
    expect(document.querySelectorAll('header nav a')[1]!.textContent).toBe('📰 Nachrichten');
    expect(document.querySelector('header button')!.getAttribute('aria-label')).toBe('Design wechseln');
    expect(document.querySelector('footer a')!.textContent).toBe('Nachrichten');
    // Page content outside the shared chrome is left to data-i18n keys.
    expect(document.querySelector('main h2')!.textContent).toBe('News');
  });

  it('keeps an emoji prefix that shares the text with the label', async () => {
    const { translateSharedChrome } = await import('../src/browser/i18n/index.js');
    document.body.innerHTML = '<header><nav><a href="/p.html">👤 Politicians</a></nav></header>';
    translateSharedChrome(document);
    expect(document.querySelector('header a')!.textContent).toBe('👤 Politiker');
  });
});
