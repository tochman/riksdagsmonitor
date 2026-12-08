/**
 * @file tests/design-foundation/frame-runtime.test.ts
 * @description The frame follows the interface language in the browser
 * (US-0405 U2, US1.4 AC1.4.1/AC1.4.3, US1.5 AC1.5.2). Articles and other
 * content pages keep their own language: `?lang=` translates and turns only
 * the frame (header, footer, skip link), never `<html lang>` or the article.
 * On every page kind the footer language row marks the active language.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { initI18n } from '../../src/browser/i18n/index.js';
import { buildFrameFooter } from '../../scripts/render-lib/chrome/footer.js';
import { buildFrameHeader } from '../../scripts/render-lib/chrome/header.js';

const LOCALES = path.resolve(__dirname, '../../src/browser/i18n/locales');
const locale = (lang: string): Record<string, unknown> => JSON.parse(readFileSync(path.join(LOCALES, `${lang}.json`), 'utf8')) as Record<string, unknown>;
const RESOURCES = { en: locale('en'), sv: locale('sv'), de: locale('de'), ar: locale('ar'), he: locale('he') };

/** The value at a dotted key in a locale. */
function value(lang: keyof typeof RESOURCES, key: string): string {
  let at: unknown = RESOURCES[lang];
  for (const part of key.split('.')) at = (at as Record<string, unknown>)[part];
  return at as string;
}

const ARTICLE = 'news/2026-04-24-x-en.html';
const ARTICLE_TEXT = 'The Riksdag voted on the budget today.';

/** A content page: an English article with the frame, no `data-rm-lang`. */
function contentPage(): void {
  document.documentElement.removeAttribute('data-rm-lang');
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';
  document.body.innerHTML = `${buildFrameHeader({ lang: 'en', canonicalPath: ARTICLE })}
<main id="main"><article><p class="body">${ARTICLE_TEXT}</p></article></main>
${buildFrameFooter({ lang: 'en', canonicalPath: ARTICLE, alternates: { en: ARTICLE, sv: 'news/2026-04-24-x-sv.html' } })}`;
}

function visit(search: string): void {
  window.history.replaceState({}, '', `/news/2026-04-24-x-en.html${search}`);
}

const frame = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('[data-rm-frame]'));
const frameTexts = (): HTMLElement[] => frame().flatMap((el) => Array.from(el.querySelectorAll<HTMLElement>('[data-i18n^="frame."]')));
const current = (): string[] =>
  Array.from(document.querySelectorAll('nav.rm-frame-languages a[aria-current="true"]')).map((a) => a.getAttribute('data-rm-frame-language') ?? '');

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  document.body.innerHTML = '';
  visit('');
});

describe('the frame in the interface language on content pages', () => {
  it('?lang=de translates every frame text in the header and footer', async () => {
    contentPage();
    visit('?lang=de');
    await initI18n({ resources: RESOURCES });
    const texts = frameTexts();
    expect(texts.length).toBeGreaterThanOrEqual(10);
    for (const el of texts) {
      const key = el.getAttribute('data-i18n')!;
      expect(el.textContent, key).toBe(value('de', key));
    }
    expect(document.querySelector('[data-i18n="frame.tagline"]')?.textContent).toBe('Schwedens Parlament, verständlich erklärt. Open Source.');
  });

  it('?lang=ar and ?lang=he set dir="rtl" and lang on the header and footer only', async () => {
    for (const lang of ['ar', 'he'] as const) {
      contentPage();
      visit(`?lang=${lang}`);
      await initI18n({ resources: RESOURCES });
      for (const el of frame()) {
        expect(el.getAttribute('dir'), `${lang} ${el.tagName}`).toBe('rtl');
        expect(el.getAttribute('lang'), `${lang} ${el.tagName}`).toBe(lang);
      }
      expect(document.querySelector('main')!.hasAttribute('dir')).toBe(false);
      expect(document.querySelector('main')!.hasAttribute('lang')).toBe(false);
      expect(document.querySelector('[data-i18n="frame.tagline"]')?.textContent).toBe(value(lang, 'frame.tagline'));
    }
  });

  it('keeps <html lang> and the article text in the content language', async () => {
    contentPage();
    visit('?lang=de');
    await initI18n({ resources: RESOURCES });
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.hasAttribute('data-rm-lang')).toBe(false);
    expect(document.querySelector('.body')?.textContent).toBe(ARTICLE_TEXT);
  });

  it('moves aria-current="true" in the footer row to the active language on every page kind', async () => {
    contentPage();
    visit('?lang=de');
    await initI18n({ resources: RESOURCES });
    expect(current()).toEqual(['de']);

    // A browser-translated page: the head script set data-rm-lang.
    contentPage();
    visit('?lang=sv');
    document.documentElement.setAttribute('data-rm-lang', 'sv');
    await initI18n({ resources: RESOURCES });
    expect(current()).toEqual(['sv']);
  });

  it('falls back to English for an unknown ?lang= value', async () => {
    contentPage();
    visit('?lang=xx');
    await initI18n({ resources: RESOURCES });
    expect(document.querySelector('[data-i18n="frame.tagline"]')?.textContent).toBe(value('en', 'frame.tagline'));
    for (const el of frame()) expect(el.hasAttribute('lang')).toBe(false);
    expect(current()).toEqual(['en']);
  });

  it('switching back to English restores the frame', async () => {
    contentPage();
    visit('?lang=ar');
    await initI18n({ resources: RESOURCES });
    expect(document.querySelector('[data-i18n="frame.tagline"]')?.textContent).toBe(value('ar', 'frame.tagline'));

    visit('?lang=en');
    await initI18n({ resources: RESOURCES });
    for (const el of frameTexts()) {
      const key = el.getAttribute('data-i18n')!;
      expect(el.textContent, key).toBe(value('en', key));
    }
    for (const el of frame()) {
      expect(el.hasAttribute('dir')).toBe(false);
      expect(el.hasAttribute('lang')).toBe(false);
    }
    expect(current()).toEqual(['en']);
  });
});
