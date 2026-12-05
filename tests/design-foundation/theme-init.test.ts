/**
 * @file tests/design-foundation/theme-init.test.ts
 * @description The anti-flash head script: with nothing saved the page is
 * light, and a saved choice wins, whatever `prefers-color-scheme` says
 * (AC1.6.1). Every page builder ships this one script.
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

function runThemeInit(stored: string | null, prefersDark: boolean): Run {
  const store = new Map<string, string>(stored === null ? [] : [['riksdagsmonitor-theme', stored]]);
  let theme: string | null = null;
  const doc = { documentElement: { setAttribute: (name: string, value: string) => { if (name === 'data-theme') theme = value; } } };
  const win = { matchMedia: (q: string) => ({ matches: prefersDark && q.includes('dark') }) };
  const storage = {
    getItem: (k: string): string | null => store.get(k) ?? null,
    setItem: (k: string, v: string): void => { store.set(k, v); },
    removeItem: (k: string): void => { store.delete(k); },
  };
  new Function('window', 'document', 'localStorage', THEME_INIT_INLINE)(win, doc, storage);
  return { theme, stored: store.get('riksdagsmonitor-theme') ?? null };
}

describe('theme init (AC1.6.1)', () => {
  it('shows the light theme with nothing saved, even when the system prefers dark', () => {
    expect(runThemeInit(null, true).theme).toBe('light');
    expect(runThemeInit(null, false).theme).toBe('light');
  });

  it('shows the dark theme when "dark" is saved, even when the system prefers light', () => {
    expect(runThemeInit('dark', false).theme).toBe('dark');
  });

  it('treats an unknown saved value as no choice: light, and the bad value is removed', () => {
    expect(runThemeInit('sepia', true)).toEqual({ theme: 'light', stored: null });
  });

  it('is the one head script every chrome page ships, and it no longer reads prefers-color-scheme', () => {
    expect(THEME_INIT_INLINE).not.toContain('prefers-color-scheme');
    const head = renderChromeHead({ lang: 'en', title: 'T', description: 'd', canonicalPath: 'news/x-en.html' });
    expect(head).toContain(THEME_INIT_SCRIPT_TAG);
    expect(head.match(/riksdagsmonitor-theme/g)).toHaveLength(1);
  });
});
