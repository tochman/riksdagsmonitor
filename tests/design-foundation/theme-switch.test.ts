/**
 * @file tests/design-foundation/theme-switch.test.ts
 * @description The header's dark theme switch (AC1.6.2): pressing it turns
 * the dark theme on, sets `aria-pressed="true"` and saves the choice;
 * pressing again returns to light; storage that throws still switches for
 * the visit. It replaces the old `js/theme-toggle.js`, which is deleted.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { initThemeSwitch, THEME_STORAGE_KEY, type ThemeStorage } from '../../src/browser/frame/theme-switch.js';
import { buildFrameHeader } from '../../scripts/render-lib/chrome/header.js';

const ROOT = resolve(__dirname, '..', '..');

function memoryStorage(initial: Record<string, string> = {}): ThemeStorage & { readonly data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v); },
  };
}

const throwingStorage: ThemeStorage = {
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('blocked'); },
};

const button = (): HTMLButtonElement => document.querySelector<HTMLButtonElement>('button[data-rm-theme-switch]')!;

describe('theme switch (AC1.6.2)', () => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', 'light');
    document.body.innerHTML = buildFrameHeader({ lang: 'en', canonicalPath: 'news/index.html' });
  });

  it('starts unpressed on a light page', () => {
    initThemeSwitch(document, memoryStorage());
    expect(button().getAttribute('aria-pressed')).toBe('false');
  });

  it('starts pressed when the head script already applied the dark theme', () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    initThemeSwitch(document, memoryStorage());
    expect(button().getAttribute('aria-pressed')).toBe('true');
  });

  it('turns the dark theme on, presses the button and saves the choice; pressing again returns to light', () => {
    const storage = memoryStorage();
    initThemeSwitch(document, storage);
    button().click();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(button().getAttribute('aria-pressed')).toBe('true');
    expect(storage.data.get(THEME_STORAGE_KEY)).toBe('dark');
    button().click();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(button().getAttribute('aria-pressed')).toBe('false');
    expect(storage.data.get(THEME_STORAGE_KEY)).toBe('light');
  });

  it('still switches for the visit when storage throws', () => {
    initThemeSwitch(document, throwingStorage);
    button().click();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(button().getAttribute('aria-pressed')).toBe('true');
  });

  it('does nothing on a page without the switch, and wires a button only once', () => {
    document.body.innerHTML = '<main></main>';
    expect(() => initThemeSwitch(document, memoryStorage())).not.toThrow();
    document.body.innerHTML = buildFrameHeader({ lang: 'en', canonicalPath: 'index.html' });
    initThemeSwitch(document, memoryStorage());
    initThemeSwitch(document, memoryStorage());
    button().click();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('replaces the old theme toggle script, which is deleted', () => {
    expect(existsSync(resolve(ROOT, 'js', 'theme-toggle.js'))).toBe(false);
    expect(existsSync(resolve(ROOT, 'public', 'js', 'theme-toggle.js'))).toBe(false);
  });
});
