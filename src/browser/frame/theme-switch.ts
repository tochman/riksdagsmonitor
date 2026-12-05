/**
 * @module Frame/ThemeSwitch
 * @description The header's dark theme switch (AC1.6.2). A toggle button
 * (`button[data-rm-theme-switch]`, `aria-pressed`) that sets
 * `html[data-theme]` to `dark` or `light` and saves the choice under the
 * same storage key the anti-flash head script reads (`js/theme-init.js`),
 * so the choice survives a reload. When storage is blocked or throws, the
 * switch still works for the visit. Replaces the old `js/theme-toggle.js`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

/** Storage key shared with the anti-flash head script. */
export const THEME_STORAGE_KEY = 'riksdagsmonitor-theme';

export type Theme = 'light' | 'dark';

/** The part of `Storage` the switch uses. */
export interface ThemeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const SWITCH_SELECTOR = 'button[data-rm-theme-switch]';
const WIRED_ATTR = 'data-rm-theme-wired';

/** The browser's local storage, or `null` when reading it throws (privacy modes). */
export function browserStorage(): ThemeStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The theme on the page now; anything but `dark` is light (the default, AC1.6.1). */
export function currentTheme(doc: Document): Theme {
  return doc.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function saveTheme(storage: ThemeStorage | null, theme: Theme): void {
  if (!storage) return;
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage full or blocked: the theme still applies for this visit.
  }
}

/** Apply `theme` to the page and every switch on it. */
export function applyTheme(doc: Document, theme: Theme): void {
  doc.documentElement.setAttribute('data-theme', theme);
  doc.querySelectorAll<HTMLButtonElement>(SWITCH_SELECTOR).forEach((button) => {
    button.setAttribute('aria-pressed', String(theme === 'dark'));
  });
}

/**
 * Wire every theme switch on the page. The starting state is the theme the
 * head script already applied. Safe to call more than once: a button is
 * wired only the first time.
 */
export function initThemeSwitch(doc: Document = document, storage: ThemeStorage | null = browserStorage()): void {
  const buttons = Array.from(doc.querySelectorAll<HTMLButtonElement>(SWITCH_SELECTOR));
  if (buttons.length === 0) return;
  applyTheme(doc, currentTheme(doc));
  for (const button of buttons) {
    if (button.hasAttribute(WIRED_ATTR)) continue;
    button.setAttribute(WIRED_ATTR, '');
    button.addEventListener('click', () => {
      const next: Theme = currentTheme(doc) === 'dark' ? 'light' : 'dark';
      applyTheme(doc, next);
      saveTheme(storage, next);
    });
  }
}
