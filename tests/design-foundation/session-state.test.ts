/**
 * @file tests/design-foundation/session-state.test.ts
 * @description Signed-in state of the frame header. `GET /api/session`
 * with `{ signedIn: true }` shows "Your account" in place of Subscribe and
 * adds "Members' area" to the menu (AC8.3.2). Signed out, a server error, a
 * network error, a bad reply and a 3-second timeout all leave the
 * signed-out frame; every failure logs one warning (AC8.9.2, frame part).
 * The email in the reply never reaches the page or storage.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import {
  initSessionState,
  SESSION_ENDPOINT,
  SESSION_TIMEOUT_MS,
  type SessionFetch,
} from '../../src/browser/frame/session-state.js';
import { buildFrameHeader } from '../../scripts/render-lib/chrome/header.js';

const EMAIL = 'reader@example.org';

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function setup(lang: 'en' | 'sv' = 'en'): void {
  const path = lang === 'en' ? 'news/x-en.html' : 'news/x-sv.html';
  document.body.innerHTML = buildFrameHeader({ lang, canonicalPath: path });
}

const account = (): HTMLAnchorElement => document.querySelector<HTMLAnchorElement>('[data-rm-account-link]')!;
const members = (): NodeListOf<HTMLAnchorElement> => document.querySelectorAll<HTMLAnchorElement>('[data-rm-frame-item="members"]');

describe('session state (AC8.3.2, AC8.9.2)', () => {
  let warn: Mock<(message: string, ...details: unknown[]) => void>;
  let signedOutHtml: string;

  beforeEach(() => {
    setup();
    signedOutHtml = document.body.innerHTML;
    warn = vi.fn<(message: string, ...details: unknown[]) => void>();
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks the session endpoint with credentials and an abort signal', async () => {
    const fetchFn = vi.fn<SessionFetch>(async () => json({ signedIn: false }));
    await initSessionState({ doc: document, fetchFn, logger: { warn } });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toBe(SESSION_ENDPOINT);
    expect(init?.credentials).toBe('include');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('signed in: shows "Your account" instead of Subscribe and adds "Members\' area", never the email', async () => {
    const signedIn = await initSessionState({ doc: document, fetchFn: async () => json({ signedIn: true, email: EMAIL }), logger: { warn } });
    expect(signedIn).toBe(true);
    expect(account().textContent?.trim()).toBe('Your account');
    expect(account().getAttribute('href')).toBe('../account/index.html');
    expect(account().getAttribute('data-i18n')).toBe('frame.account');
    expect(members()).toHaveLength(1);
    expect(members()[0]!.textContent?.trim()).toBe("Members' area");
    expect(members()[0]!.getAttribute('href')).toBe('../members/index.html');
    expect(document.documentElement.outerHTML).not.toContain(EMAIL);
    expect(JSON.stringify({ ...localStorage })).not.toContain(EMAIL);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(EMAIL);
    expect(warn).not.toHaveBeenCalled();
  });

  it('signed in on a Swedish page: Swedish labels and ?lang=sv links', async () => {
    setup('sv');
    await initSessionState({ doc: document, fetchFn: async () => json({ signedIn: true }), logger: { warn } });
    expect(account().textContent?.trim()).toBe('Ditt konto');
    expect(account().getAttribute('href')).toBe('../account/index.html?lang=sv');
    expect(members()[0]!.textContent?.trim()).toBe('Medlemssidor');
  });

  it('applying the signed-in state twice adds "Members\' area" once', async () => {
    const fetchFn: SessionFetch = async () => json({ signedIn: true });
    await initSessionState({ doc: document, fetchFn, logger: { warn } });
    await initSessionState({ doc: document, fetchFn, logger: { warn } });
    expect(members()).toHaveLength(1);
  });

  it('signed out: leaves the frame unchanged and logs nothing', async () => {
    const signedIn = await initSessionState({ doc: document, fetchFn: async () => json({ signedIn: false }), logger: { warn } });
    expect(signedIn).toBe(false);
    expect(document.body.innerHTML).toBe(signedOutHtml);
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    ['the service reports an error', async () => json({ signedIn: false, error: 'auth_unavailable' })],
    ['a 500', async () => json({ error: 'boom' }, 500)],
    ['a network error', async () => { throw new TypeError('Failed to fetch'); }],
    ['a reply that is not JSON', async () => new Response('<html>', { status: 200 })],
    ['a reply of the wrong shape', async () => json({ signedIn: 'yes' })],
  ] as ReadonlyArray<readonly [string, SessionFetch]>)('%s: leaves the signed-out frame and logs one warning', async (_name, fetchFn) => {
    const signedIn = await initSessionState({ doc: document, fetchFn, logger: { warn } });
    expect(signedIn).toBe(false);
    expect(document.body.innerHTML).toBe(signedOutHtml);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toMatch(/session/i);
  });

  it('times out after 3 seconds: signed-out frame and one warning', async () => {
    vi.useFakeTimers();
    const fetchFn: SessionFetch = (_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    });
    const pending = initSessionState({ doc: document, fetchFn, logger: { warn } });
    await vi.advanceTimersByTimeAsync(SESSION_TIMEOUT_MS - 1);
    expect(warn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toBe(false);
    expect(SESSION_TIMEOUT_MS).toBe(3000);
    expect(document.body.innerHTML).toBe(signedOutHtml);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('does nothing on a page without the frame', async () => {
    document.body.innerHTML = '<main></main>';
    const signedIn = await initSessionState({ doc: document, fetchFn: async () => json({ signedIn: true }), logger: { warn } });
    expect(signedIn).toBe(true);
    expect(document.body.innerHTML).toBe('<main></main>');
  });
});

describe('session state clears the dashboard access cache (US-0405 U6, ADR-002)', () => {
  const ACCESS_KEY = 'rm.access.v1';
  const cached = JSON.stringify({ result: 'subscribed', at: Date.now() });
  const quiet = { warn: () => undefined };

  /** A real in-memory Storage; `tests/setup.ts` replaces `sessionStorage` with a no-op mock. */
  function memoryStorage(): Storage {
    const items = new Map<string, string>();
    return {
      get length() {
        return items.size;
      },
      clear: () => items.clear(),
      getItem: (key) => items.get(key) ?? null,
      key: (index) => [...items.keys()][index] ?? null,
      removeItem: (key) => {
        items.delete(key);
      },
      setItem: (key, value) => {
        items.set(key, String(value));
      },
    };
  }

  beforeEach(() => {
    setup();
    vi.stubGlobal('sessionStorage', memoryStorage());
    sessionStorage.setItem(ACCESS_KEY, cached);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('signed out (signed out in this tab or elsewhere): removes the cached access result', async () => {
    await initSessionState({ doc: document, fetchFn: async () => json({ signedIn: false }), logger: quiet });
    expect(sessionStorage.getItem(ACCESS_KEY)).toBeNull();
  });

  it('signed in, or the check failed: keeps the cached access result', async () => {
    await initSessionState({ doc: document, fetchFn: async () => json({ signedIn: true }), logger: quiet });
    expect(sessionStorage.getItem(ACCESS_KEY)).toBe(cached);
    await initSessionState({ doc: document, fetchFn: async () => { throw new TypeError('Failed to fetch'); }, logger: quiet });
    expect(sessionStorage.getItem(ACCESS_KEY)).toBe(cached);
  });
});
