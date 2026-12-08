/**
 * @module Frame/SessionState
 * @description Signed-in state of the frame header. Asks `GET /api/session`
 * (with credentials, 3-second timeout). When the reply is
 * `{ signedIn: true }`, the Subscribe link becomes "Your account" and the
 * main menu gains "Members' area" (AC8.3.2).
 *
 * Anything else leaves the signed-out frame unchanged, so the free site
 * keeps working when the account service is down (AC8.9.2, frame part):
 * a plain `{ signedIn: false }` silently, and a network error, timeout,
 * non-2xx status, unreadable reply or `{ signedIn: false, error }` with one
 * warning. The email in the reply is never read, written to the page or
 * stored.
 *
 * A plain signed-out reply also clears the dashboard gate's cached access
 * result (`clearAccessCache`, US-0405 U6, ADR-002): the browser has no
 * sign-out handler of its own, so this is where a sign-out is first seen.
 * A failed check keeps the cache.
 *
 * Labels come from i18next when the page is translated in the browser, and
 * otherwise from the `data-rm-*-label` attributes the header builder writes
 * in the page's own language.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { clearAccessCache } from '../members/access.js';
import { MEMBERS_MENU_ITEM, sectionForPath } from './current-section.js';

/** The session endpoint served by `supabase/functions/session`. */
export const SESSION_ENDPOINT = '/api/session';
/** How long to wait for the session reply before showing the signed-out frame. */
export const SESSION_TIMEOUT_MS = 3000;

export type SessionFetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface SessionLogger {
  warn(message: string, ...details: unknown[]): void;
}

/** Translate an interface-text key, or `null` when the page has no translation for it. */
export type FrameTranslate = (key: string) => string | null;

export interface SessionOptions {
  readonly doc?: Document;
  readonly fetchFn?: SessionFetch;
  readonly logger?: SessionLogger;
  readonly timeoutMs?: number;
  readonly translate?: FrameTranslate;
}

/** A failed session check, with a short reason for the warning. */
class SessionCheckError extends Error {}

/**
 * Ask the session endpoint whether the visitor is signed in. Resolves
 * `false` for a plain signed-out reply; throws {@link SessionCheckError}
 * (or the fetch error) for every failure.
 */
export async function fetchSignedIn(fetchFn: SessionFetch, timeoutMs: number = SESSION_TIMEOUT_MS): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response: Response;
    try {
      response = await fetchFn(SESSION_ENDPOINT, {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
    } catch (err) {
      if (controller.signal.aborted) throw new SessionCheckError(`no reply within ${timeoutMs} ms`, { cause: err });
      throw err;
    }
    if (!response.ok) throw new SessionCheckError(`HTTP ${response.status}`);
    let body: unknown;
    try {
      body = await response.json();
    } catch (err) {
      throw new SessionCheckError('the reply is not JSON', { cause: err });
    }
    if (typeof body !== 'object' || body === null || typeof (body as { signedIn?: unknown }).signedIn !== 'boolean') {
      throw new SessionCheckError('the reply has no signedIn flag');
    }
    const { signedIn, error } = body as { signedIn: boolean; error?: unknown };
    if (!signedIn && typeof error === 'string') throw new SessionCheckError(`the service reported "${error}"`);
    return signedIn;
  } finally {
    clearTimeout(timer);
  }
}

function label(translate: FrameTranslate | undefined, key: string, fallback: string | null): string | null {
  return translate?.(key) ?? fallback;
}

/**
 * Show the signed-in frame: "Your account" in place of Subscribe and
 * "Members' area" at the end of the menu. Idempotent; does nothing on a
 * page without the frame.
 */
export function applySignedIn(doc: Document, translate?: FrameTranslate): void {
  const account = doc.querySelector<HTMLAnchorElement>('a[data-rm-account-link]');
  if (account && account.getAttribute('data-rm-account-state') !== 'signed-in') {
    const text = label(translate, 'frame.account', account.getAttribute('data-rm-account-label'));
    if (text) account.textContent = text;
    account.setAttribute('href', (account.getAttribute('href') ?? '').replace('subscribe/index.html', 'account/index.html'));
    account.setAttribute('data-i18n', 'frame.account');
    account.setAttribute('data-rm-account-state', 'signed-in');
  }

  const menu = doc.querySelector<HTMLUListElement>('[data-rm-frame-menu]');
  if (!menu || menu.querySelector('[data-rm-frame-item="members"]')) return;
  const news = menu.querySelector<HTMLAnchorElement>('[data-rm-frame-item="news"]');
  const text = label(translate, MEMBERS_MENU_ITEM.key, menu.getAttribute('data-rm-members-label'));
  if (!news || !text) return;
  const link = doc.createElement('a');
  link.setAttribute('href', (news.getAttribute('href') ?? '').replace('news/index.html', MEMBERS_MENU_ITEM.path));
  link.setAttribute('data-rm-frame-item', MEMBERS_MENU_ITEM.section);
  link.setAttribute('data-i18n', MEMBERS_MENU_ITEM.key);
  if (sectionForPath(doc.location?.pathname ?? '') === 'members') link.setAttribute('aria-current', 'page');
  link.textContent = text;
  const item = doc.createElement('li');
  item.appendChild(link);
  menu.appendChild(item);
}

/**
 * Check the session and show the signed-in frame when signed in. Resolves
 * whether the visitor is signed in; never rejects.
 */
export async function initSessionState(options: SessionOptions = {}): Promise<boolean> {
  const doc = options.doc ?? document;
  const logger = options.logger ?? console;
  const fetchFn = options.fetchFn ?? ((url, init) => fetch(url, init));
  try {
    const signedIn = await fetchSignedIn(fetchFn, options.timeoutMs ?? SESSION_TIMEOUT_MS);
    if (signedIn) applySignedIn(doc, options.translate);
    else clearAccessCache();
    return signedIn;
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    logger.warn(`Session check failed (${reason}); showing the signed-out header.`);
    return false;
  }
}
