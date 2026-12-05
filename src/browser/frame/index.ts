/**
 * @module Frame
 * @description Browser side of the shared page frame (SiteFrame): wires the
 * theme switch and shows the signed-in header state. The frame markup itself
 * is written into every page by `scripts/render-lib/chrome/header.ts` and
 * `footer.ts`; this module only adds behaviour.
 *
 * Started from the three page entries (`i18n-entry.ts` on render-lib pages,
 * `main.ts` on the homepage and dashboards, `cia-entry.ts` on the CIA
 * dashboard hub), so every page type runs it once.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { hasKey, t } from '../i18n/index.js';
import { initSessionState, type SessionOptions } from './session-state.js';
import { initThemeSwitch } from './theme-switch.js';

export { FRAME_MENU, MEMBERS_MENU_ITEM, sectionForPath, type FrameMenuItem, type FrameSection } from './current-section.js';
export { applySignedIn, fetchSignedIn, initSessionState, SESSION_ENDPOINT, SESSION_TIMEOUT_MS } from './session-state.js';
export { applyTheme, currentTheme, initThemeSwitch, THEME_STORAGE_KEY, type Theme } from './theme-switch.js';

/** Translate with i18next when the page has the key; otherwise the builder's label is kept. */
function translateFrame(key: string): string | null {
  return hasKey(key) ? t(key) : null;
}

/**
 * Make the skip link move keyboard focus into the page's `<main>`
 * (AC1.2.1). Pages built ahead of time may have a `<main>` without
 * `tabindex`, which browsers would scroll to but not focus, so it gets
 * `tabindex="-1"` before focusing.
 */
export function initSkipLink(doc: Document = document): void {
  doc.querySelectorAll<HTMLAnchorElement>('a[data-rm-frame-item="skip"]').forEach((link) => {
    link.addEventListener('click', () => {
      const id = decodeURIComponent((link.getAttribute('href') ?? '').replace(/^#/, ''));
      const target = id ? doc.getElementById(id) : null;
      if (!target) return;
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus();
    });
  });
}

/**
 * Wire the frame: the skip link and theme switch at once, then the session
 * check. Never rejects; a failed session check leaves the signed-out frame.
 */
export async function initFrame(options: SessionOptions = {}): Promise<void> {
  const doc = options.doc ?? document;
  initSkipLink(doc);
  initThemeSwitch(doc);
  await initSessionState({ translate: translateFrame, ...options });
}
