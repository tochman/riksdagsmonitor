/**
 * @module Members/Gate
 * @description The members' pages access check in the browser (unit U8,
 * MembersArea). Every members page is a static shell: its content area is
 * `hidden` in the HTML and holds no members' content. {@link openGate} asks
 * the API first and only shows the content area when the answer is 200:
 *
 * - 401 `signed_out`: "Sign in to open the members' area", with a sign-in
 *   link that comes back to the page (AC8.4.1, AC8.4.3);
 * - 401 `session_expired`: "Your session has ended", with the same link
 *   (AC8.4.4);
 * - 403 `subscription_ended`: "Your subscription has ended", with a renew
 *   link to the plans (AC8.4.2);
 * - anything else, or no network: "temporarily unavailable".
 *
 * The server checks every request itself (`members-file`,
 * `members-briefings`); this module only turns the answer into text.
 * Every call sends the session cookies and never throws.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { t } from '../i18n/index.js';
import { SUBSCRIBE_PATH, hideNotice, showNotice, signInHref, type BillingFetch } from '../billing/api.js';

export const MEMBERS_FILE_ENDPOINT = '/api/members-file';
export const MEMBERS_BRIEFINGS_ENDPOINT = '/api/members-briefings';
export const SAVED_SEARCHES_ENDPOINT = '/api/saved-searches';

/** The address of one members' file, for example `forecasts.json`. */
export function membersFileUrl(path: string): string {
  return `${MEMBERS_FILE_ENDPOINT}?path=${encodeURIComponent(path)}`;
}

/** What the API said. */
export type MembersReply =
  | { readonly kind: 'ok'; readonly body: unknown }
  | { readonly kind: 'signed_out' | 'session_expired' | 'subscription_ended' | 'not_found' | 'unavailable' };

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** GET a members' address with the session cookies. Never throws. */
export async function requestMembers(fetchFn: BillingFetch, url: string): Promise<MembersReply> {
  let response: Response;
  try {
    response = await fetchFn(url, { method: 'GET', credentials: 'include', headers: { Accept: 'application/json' } });
  } catch {
    return { kind: 'unavailable' };
  }
  const body = await readJson(response);
  if (response.ok) return body === null ? { kind: 'unavailable' } : { kind: 'ok', body };
  const error = typeof body === 'object' && body !== null ? (body as Record<string, unknown>).error : null;
  if (response.status === 401) return { kind: error === 'session_expired' ? 'session_expired' : 'signed_out' };
  if (response.status === 403 && error === 'subscription_ended') return { kind: 'subscription_ended' };
  if (response.status === 404) return { kind: 'not_found' };
  return { kind: 'unavailable' };
}

/** The three parts every members page has. */
export interface GateElements {
  readonly loading: HTMLElement;
  readonly notice: HTMLElement;
  readonly content: HTMLElement;
}

export function findGate(root: ParentNode): GateElements | null {
  const loading = root.querySelector<HTMLElement>('[data-rm-members-loading]');
  const notice = root.querySelector<HTMLElement>('[data-rm-members-notice]');
  const content = root.querySelector<HTMLElement>('[data-rm-members-content]');
  return loading && notice && content ? { loading, notice, content } : null;
}

/** Show the notice for a refused or failed request. */
export function showRefusal(notice: HTMLElement, kind: Exclude<MembersReply['kind'], 'ok'>, returnTo: string): void {
  switch (kind) {
    case 'signed_out':
      showNotice(notice, 'info', t('members.gate.signedOut'), { href: signInHref(returnTo), labelKey: 'billing.links.signIn' });
      return;
    case 'session_expired':
      showNotice(notice, 'info', t('members.gate.sessionExpired'), { href: signInHref(returnTo), labelKey: 'billing.links.signIn' });
      return;
    case 'subscription_ended':
      showNotice(notice, 'info', t('members.gate.ended'), { href: SUBSCRIBE_PATH, labelKey: 'members.gate.renew' });
      return;
    default:
      showNotice(notice, 'error', t('members.gate.unavailable'));
  }
}

/**
 * Run the access check through `url`. Resolves with the answer's body and
 * shows the content area when it passes; otherwise shows the notice, keeps
 * the content hidden and resolves with `null`.
 */
export async function openGate(els: GateElements, fetchFn: BillingFetch, url: string, returnTo: string): Promise<unknown> {
  els.content.hidden = true;
  els.loading.hidden = false;
  hideNotice(els.notice);
  const reply = await requestMembers(fetchFn, url);
  els.loading.hidden = true;
  if (reply.kind !== 'ok') {
    showRefusal(els.notice, reply.kind, returnTo);
    return null;
  }
  els.content.hidden = false;
  return reply.body;
}

/** The page's own path, which a sign-in comes back to. */
export function currentPath(): string {
  return window.location.pathname.replace(/index\.html$/, '');
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function asText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** A new element with text, built with DOM APIs, never markup. */
export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
