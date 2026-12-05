/**
 * @file tests/design-foundation/languages.test.ts
 * @description Interface language choice, as the ACs name it: `?lang=de`
 * wins over a saved choice (AC1.4.4), an Arabic browser with nothing saved
 * gives Arabic and an unoffered browser language gives English (AC1.4.3),
 * the picker lists all 14 languages in their own names (AC1.4.1), and Arabic
 * and Hebrew pages are right to left (AC1.5.1). The resolution runs through
 * both the module and the inline head script that sets `<html dir>` before
 * first paint.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, it, expect } from 'vitest';
import { LANGUAGE_INFO, SUPPORTED_LANGUAGES, resolveLanguage } from '../../src/browser/i18n/languages.js';
import { LANGUAGE_HEAD_SCRIPT } from '../../src/browser/i18n/head-script.js';
import { renderLanguageSelect } from '../../src/browser/i18n/switcher.js';

interface HeadRun {
  readonly lang: string;
  readonly dir: string;
  readonly rmLang: string | null;
}

/** Run the inline head script with a given URL query, saved choice and browser languages. */
function runHeadScript(search: string, stored: string | null, browser: readonly string[]): HeadRun {
  const store = new Map<string, string>(stored ? [['riksdagsmonitor-lang', stored]] : []);
  const html = document.createElement('html');
  const fakeStorage = {
    getItem: (k: string): string | null => store.get(k) ?? null,
    setItem: (k: string, v: string): void => { store.set(k, v); },
  };
  const run = new Function('document', 'location', 'localStorage', 'navigator', 'setTimeout', LANGUAGE_HEAD_SCRIPT);
  run({ documentElement: html }, { search }, fakeStorage, { languages: browser, language: browser[0] }, () => 0);
  return { lang: html.lang, dir: html.dir, rmLang: html.getAttribute('data-rm-lang') };
}

describe('interface language', () => {
  afterEach(() => localStorage.clear());

  it('?lang=de wins over a saved choice (AC1.4.4)', () => {
    expect(resolveLanguage({ search: '?lang=de', stored: 'ar', browser: ['sv-SE'] })).toBe('de');
    expect(runHeadScript('?lang=de', 'ar', ['sv-SE']).rmLang).toBe('de');
  });

  it('an Arabic browser with nothing saved gives Arabic, right to left (AC1.4.3, AC1.5.1)', () => {
    expect(resolveLanguage({ search: '', stored: null, browser: ['ar-SA'] })).toBe('ar');
    expect(runHeadScript('', null, ['ar-SA'])).toEqual({ lang: 'ar', dir: 'rtl', rmLang: 'ar' });
  });

  it('a browser language the site does not offer gives English (AC1.4.3)', () => {
    expect(resolveLanguage({ search: '', stored: null, browser: ['pt-BR', 'ru'] })).toBe('en');
    expect(runHeadScript('', null, ['pt-BR', 'ru'])).toEqual({ lang: 'en', dir: 'ltr', rmLang: 'en' });
  });

  it('a saved choice is kept when there is no ?lang= (AC1.4.2)', () => {
    expect(resolveLanguage({ search: '', stored: 'ar', browser: ['en-GB'] })).toBe('ar');
    expect(runHeadScript('', 'ar', ['en-GB']).rmLang).toBe('ar');
  });

  it('the picker lists all 14 languages, each in its own name (AC1.4.1)', () => {
    const host = document.createElement('div');
    host.innerHTML = renderLanguageSelect('en');
    const options = Array.from(host.querySelectorAll('option'));
    expect(options.map((o) => o.value)).toEqual([...SUPPORTED_LANGUAGES]);
    expect(options.map((o) => o.textContent)).toEqual(SUPPORTED_LANGUAGES.map((l) => LANGUAGE_INFO[l].nativeName));
    expect(options.find((o) => o.value === 'ar')?.textContent).toBe('العربية');
    expect(options.find((o) => o.value === 'de')?.getAttribute('lang')).toBe('de');
  });

  it('only Arabic and Hebrew are right to left (AC1.5.1)', () => {
    const rtl = SUPPORTED_LANGUAGES.filter((l) => LANGUAGE_INFO[l].dir === 'rtl');
    expect(rtl).toEqual(['ar', 'he']);
    expect(runHeadScript('?lang=he', null, []).dir).toBe('rtl');
  });
});
