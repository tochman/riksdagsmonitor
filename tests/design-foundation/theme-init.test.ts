/**
 * @file tests/design-foundation/theme-init.test.ts
 * @description The anti-flash head script (US1.11, FR4): a stored choice
 * wins; with nothing stored, the computer's `prefers-color-scheme` setting
 * picks the starting theme (AC1.11.1). An invalid stored value is removed,
 * and blocked storage falls back to the computer's setting. Every page
 * builder ships this one script.
 *
 * These tests replace the earlier "light by default" ones (old AC1.6.1) on
 * purpose: FR4.1 now lets the computer's setting choose when the visitor
 * has not.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { THEME_INIT_INLINE, THEME_INIT_SCRIPT_TAG } from '../../scripts/shared/theme-init.js';
import { renderChromeHead } from '../../scripts/render-lib/chrome/head.js';

interface Run {
  readonly theme: string | null;
  readonly stored: string | null;
}

interface Options {
  readonly blocked?: boolean;
  readonly noMatchMedia?: boolean;
}

function runThemeInit(stored: string | null, prefersDark: boolean, options: Options = {}): Run {
  const store = new Map<string, string>(stored === null ? [] : [['riksdagsmonitor-theme', stored]]);
  let theme: string | null = null;
  const doc = { documentElement: { setAttribute: (name: string, value: string) => { if (name === 'data-theme') theme = value; } } };
  const win = options.noMatchMedia
    ? {}
    : { matchMedia: (q: string) => ({ matches: prefersDark && q === '(prefers-color-scheme: dark)' }) };
  const blocked = (): never => { throw new Error('SecurityError: storage is blocked'); };
  const storage = {
    getItem: (k: string): string | null => (options.blocked ? blocked() : store.get(k) ?? null),
    setItem: (k: string, v: string): void => { if (options.blocked) blocked(); store.set(k, v); },
    removeItem: (k: string): void => { if (options.blocked) blocked(); store.delete(k); },
  };
  new Function('window', 'document', 'localStorage', THEME_INIT_INLINE)(win, doc, storage);
  return { theme, stored: store.get('riksdagsmonitor-theme') ?? null };
}

describe('theme init (US1.11, FR4)', () => {
  it('a stored "dark" or "light" wins over the computer setting', () => {
    expect(runThemeInit('dark', false).theme).toBe('dark');
    expect(runThemeInit('light', true).theme).toBe('light');
  });

  it('with nothing stored, the computer setting picks the starting theme (AC1.11.1)', () => {
    expect(runThemeInit(null, true).theme).toBe('dark');
    expect(runThemeInit(null, false).theme).toBe('light');
  });

  it('removes an invalid stored value and uses the computer setting', () => {
    expect(runThemeInit('sepia', true)).toEqual({ theme: 'dark', stored: null });
    expect(runThemeInit('', false)).toEqual({ theme: 'light', stored: null });
  });

  it('falls back to the computer setting when storage is blocked', () => {
    expect(runThemeInit(null, true, { blocked: true }).theme).toBe('dark');
    expect(runThemeInit(null, false, { blocked: true }).theme).toBe('light');
  });

  it('starts light when the browser cannot report the computer setting', () => {
    expect(runThemeInit(null, true, { noMatchMedia: true }).theme).toBe('light');
  });

  it('is the one head script every chrome page ships', () => {
    expect(THEME_INIT_INLINE).toContain("matchMedia('(prefers-color-scheme: dark)')");
    const head = renderChromeHead({ lang: 'en', title: 'T', description: 'd', canonicalPath: 'news/x-en.html' });
    expect(head).toContain(THEME_INIT_SCRIPT_TAG);
    expect(head.match(/riksdagsmonitor-theme/g)).toHaveLength(1);
  });
});
