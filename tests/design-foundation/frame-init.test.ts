/**
 * @file tests/design-foundation/frame-init.test.ts
 * @description `initFrame` wires the whole frame on a page: the skip link
 * moves focus into `main`, even a `main` without `tabindex` (AC1.2.1); the
 * theme switch works (AC1.6.2); and the session check runs, falling back to
 * the signed-out frame (AC8.9.2).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { initFrame, initSkipLink } from '../../src/browser/frame/index.js';
import { buildFrameHeader } from '../../scripts/render-lib/chrome/header.js';

function page(mainAttrs: string, mainId = 'main'): void {
  document.body.innerHTML = `${buildFrameHeader({ lang: 'en', canonicalPath: 'dashboards/risk.html', mainId })}<main ${mainAttrs}><h1>Risk</h1></main>`;
}

const skip = (): HTMLAnchorElement => document.querySelector<HTMLAnchorElement>('a[data-rm-frame-item="skip"]')!;

describe('initFrame', () => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', 'light');
  });

  it('the skip link focuses a main that has no tabindex, adding tabindex="-1"', () => {
    page('id="main-content" role="main"', 'main-content');
    initSkipLink(document);
    skip().click();
    const main = document.querySelector('main')!;
    expect(main.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(main);
  });

  it('keeps an existing tabindex and ignores a skip link whose target is missing', () => {
    page('id="main" tabindex="-1"');
    initSkipLink(document);
    skip().click();
    expect(document.activeElement).toBe(document.querySelector('main'));
    document.querySelector('main')!.id = 'elsewhere';
    expect(() => skip().click()).not.toThrow();
  });

  it('wires the theme switch and runs the session check, leaving the signed-out frame on failure', async () => {
    page('id="main"');
    const warn = vi.fn();
    await initFrame({ doc: document, fetchFn: async () => new Response('', { status: 503 }), logger: { warn } });
    document.querySelector<HTMLButtonElement>('button[data-rm-theme-switch]')!.click();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.querySelector('[data-rm-account-link]')!.textContent?.trim()).toBe('Subscribe');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('uses the page labels when i18next has not loaded, on a signed-in visit', async () => {
    page('id="main"');
    await initFrame({ doc: document, fetchFn: async () => new Response(JSON.stringify({ signedIn: true }), { status: 200 }), logger: { warn: vi.fn() } });
    expect(document.querySelector('[data-rm-account-link]')!.textContent?.trim()).toBe('Your account');
    expect(document.querySelector('[data-rm-frame-item="members"]')!.textContent?.trim()).toBe("Members' area");
  });
});
