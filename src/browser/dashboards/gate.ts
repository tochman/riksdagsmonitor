/**
 * @module Dashboards/Gate
 * @description The subscriber gate on a dashboard page (US-0405 U6,
 * DashboardGate, US1.8, ADR-002, ADR-006). {@link initDashboardGate} reads
 * the page's `[data-rm-gate="<slug>"]` section and, on one of the 10
 * subscriber dashboards ({@link module:Dashboards/AccessPolicy}), goes
 * through these states:
 *
 * 1. `checking`: "Checking your subscription…" in a `role="status"` line;
 *    the dashboard container stays empty and hidden.
 * 2. `subscribed`: the dashboard container is shown and the dashboard is
 *    mounted once. Coming back from sign-in (`?rm-gate=signed-in`), the
 *    gate skips the cached answer and asks the server afresh, takes the
 *    parameter out of the address bar, and moves focus to the heading (U5).
 * 3. `for-subscribers` (signed out, or never subscribed): the "For
 *    subscribers" notice with Subscribe, then Sign in (coming back to this
 *    dashboard), then links to the free dashboards.
 * 4. `ended`: the "subscription ended" notice with "Renew your subscription".
 * 5. `unavailable`: the error notice (`role="alert"`).
 *
 * The flow is one-way: the gate decides, then mounts; the dashboard never
 * reports back. On a free dashboard the gate does nothing. The page's
 * name, summary and "what you get" are in the HTML for every visitor and
 * for search engines, and the gate never hides them.
 *
 * This is a product gate on the interactive dashboards, not data
 * protection: the CSVs stay public open data, and nothing secret or
 * personal is behind it.
 *
 * The page provides, inside the section: `[data-rm-gate-heading]` (the
 * `h1`, `tabindex="-1"`), `[data-rm-gate-status]`, `[data-rm-gate-notice]`,
 * `[data-rm-gate-sign-in]`, `[data-rm-gate-dashboard]` and
 * `[data-rm-gate-free]`, all but the heading `hidden` in the HTML.
 *
 * A profile page (US-0106 U2) also has the locked panel
 * `[data-rm-gate-locked]`, hidden in the HTML: the gate shows it in
 * `for-subscribers` (instead of the notice, the sign-in line and the free
 * links, and with its Sign in link pointing back to the page) and in
 * `ended`, and hides it otherwise. The section may name its own text keys
 * for the ended and unavailable notices (`data-rm-gate-text-ended`,
 * `data-rm-gate-text-unavailable`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { SUBSCRIBE_PATH, defaultFetch, hideNotice, showNotice, signInHref, type BillingFetch } from '../billing/api.js';
import { currentLanguage, t } from '../i18n/index.js';
import { LANGUAGE_INFO, type UiLanguage } from '../i18n/languages.js';
import { readAccess, type AccessResult } from '../members/access.js';
import { freeDashboards, tierOf } from './access-policy.js';

/** The states a gated dashboard goes through. */
export type GateState = 'checking' | 'subscribed' | 'for-subscribers' | 'ended' | 'unavailable';

/** What {@link initDashboardGate} ended with: a gate state, a free dashboard, or no gate section on the page. */
export type GateOutcome = Exclude<GateState, 'checking'> | 'free' | 'none';

const GATE_RETURN_PARAM = 'rm-gate';
const GATE_RETURN_VALUE = 'signed-in';
/** The query a sign-in comes back with, so the gate knows to move focus. */
export const GATE_RETURN_QUERY = `${GATE_RETURN_PARAM}=${GATE_RETURN_VALUE}`;

function isReturnFromSignIn(search: string): boolean {
  return new URLSearchParams(search).get(GATE_RETURN_PARAM) === GATE_RETURN_VALUE;
}

/**
 * Take `rm-gate=signed-in` out of the address bar once it has been read,
 * keeping the rest of the address, so a reload uses the cached answer again.
 */
function forgetReturnFromSignIn(): void {
  if (typeof window === 'undefined' || typeof window.history?.replaceState !== 'function') return;
  const url = new URL(window.location.href);
  if (url.searchParams.get(GATE_RETURN_PARAM) !== GATE_RETURN_VALUE) return;
  url.searchParams.delete(GATE_RETURN_PARAM);
  try {
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // The address bar cannot be changed (sandboxed frame): a reload asks the server again, which is still correct.
  }
}

export interface GateOptions {
  /** The visitor's access result; {@link readAccess} through `fetchFn` by default. */
  readonly access?: () => Promise<AccessResult>;
  /** The `fetch` the default access check uses; the browser's own by default. */
  readonly fetchFn?: BillingFetch;
  /** Mount the dashboard into its container; called only for subscribers. */
  readonly mount: (container: HTMLElement) => void | Promise<void>;
  /** The interface language; the page's by default. */
  readonly language?: UiLanguage;
  /** The page address; `window.location` by default. */
  readonly location?: { readonly pathname: string; readonly search: string };
}

interface GateElements {
  readonly section: HTMLElement;
  readonly heading: HTMLElement;
  readonly status: HTMLElement;
  readonly notice: HTMLElement;
  readonly signIn: HTMLElement;
  readonly dashboard: HTMLElement;
  readonly free: HTMLElement;
  /**
   * The optional locked panel of a profile page (US-0106 U2): what
   * subscribers also see, with Subscribe and Sign in. Shown only in
   * `for-subscribers` and `ended`; in its place the dashboard notice, sign-in
   * line and free links are left out.
   */
  readonly locked: HTMLElement | null;
}

const PARTS = {
  heading: '[data-rm-gate-heading]',
  status: '[data-rm-gate-status]',
  notice: '[data-rm-gate-notice]',
  signIn: '[data-rm-gate-sign-in]',
  dashboard: '[data-rm-gate-dashboard]',
  free: '[data-rm-gate-free]',
} as const;

/** The gate's elements; throws naming the missing ones, so a page built wrong fails loudly. */
function findElements(section: HTMLElement): GateElements {
  const found: Partial<Record<keyof typeof PARTS, HTMLElement>> = {};
  const missing: string[] = [];
  for (const [name, selector] of Object.entries(PARTS) as Array<[keyof typeof PARTS, string]>) {
    const node = section.querySelector<HTMLElement>(selector);
    if (node) found[name] = node;
    else missing.push(selector);
  }
  if (missing.length > 0) throw new Error(`Dashboard gate: the page has no ${missing.join(', ')}`);
  return { section, ...(found as Record<keyof typeof PARTS, HTMLElement>), locked: section.querySelector<HTMLElement>('[data-rm-gate-locked]') };
}

/**
 * The text key of a gate message: the page's own (`data-rm-gate-text-<name>`
 * on the section, as a profile page words it) or the dashboard's.
 */
function textKey(els: GateElements, name: 'ended' | 'unavailable'): string {
  return els.section.getAttribute(`data-rm-gate-text-${name}`) || `dashboardGate.${name}`;
}

function showLocked(els: GateElements, shown: boolean): void {
  if (els.locked) els.locked.hidden = !shown;
}

function link(href: string, text: string, testId: string): HTMLAnchorElement {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.textContent = text;
  anchor.setAttribute('data-testid', testId);
  return anchor;
}

/** A decorative notice icon (`aria-hidden`): the words carry the meaning. */
function noticeIcon(tone: 'info' | 'error'): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [name, value] of Object.entries({ 'aria-hidden': 'true', class: 'rm-gate-icon', width: '20', height: '20', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2' })) {
    svg.setAttribute(name, value);
  }
  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  for (const [name, value] of Object.entries({ cx: '12', cy: '12', r: '10' })) circle.setAttribute(name, value);
  const mark = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  mark.setAttribute('d', tone === 'error' ? 'M12 7v6M12 16h.01' : 'M12 11v5M12 8h.01');
  svg.append(circle, mark);
  return svg;
}

/** Show a notice in the gate's box, with its live-region role, icon and direction. */
function showGateNotice(els: GateElements, tone: 'info' | 'error', text: string, next?: { href: string; labelKey: string; testId: string }): void {
  showNotice(els.notice, tone, text, next ? { href: next.href, labelKey: next.labelKey } : undefined);
  els.notice.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  els.notice.prepend(noticeIcon(tone));
  if (next) els.notice.querySelector('a')?.setAttribute('data-testid', next.testId);
}

/** Empty and hide the gate's notice box, and drop its live-region role. */
function clearGateNotice(els: GateElements): void {
  hideNotice(els.notice);
  els.notice.removeAttribute('role');
}

function camelCase(slug: string): string {
  return slug.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}

/** "Free dashboards stay open to everyone: A, B, C and D." with each name a link. */
function renderFreeLinks(target: HTMLElement, language: UiLanguage): void {
  const links = freeDashboards().map((item) => link(`/dashboards/${item.slug}.html`, t(`dashboardGate.freeNames.${camelCase(item.slug)}`), 'dashboard-gate-free-link'));
  const nodes: Array<Node | string> = [t('dashboardGate.freeLead'), ' '];
  let parts: Array<{ type: string; value: string }>;
  try {
    parts = new Intl.ListFormat(language, { type: 'conjunction' }).formatToParts(links.map((a) => a.textContent ?? ''));
  } catch {
    parts = links.flatMap((a, index) => (index === 0 ? [] : [{ type: 'literal', value: ', ' }]).concat({ type: 'element', value: a.textContent ?? '' }));
  }
  let next = 0;
  for (const part of parts) nodes.push(part.type === 'element' ? links[next++]! : part.value);
  target.replaceChildren(...nodes);
}

/** Set `lang` and `dir` from the interface language on the parts the gate writes. */
function applyDirection(els: GateElements, language: UiLanguage): void {
  const info = LANGUAGE_INFO[language];
  for (const node of [els.status, els.notice, els.signIn, els.free]) {
    node.lang = info.hreflang;
    node.dir = info.dir;
  }
}

function setState(els: GateElements, state: GateState): void {
  els.section.setAttribute('data-rm-gate-state', state);
}

function showChecking(els: GateElements): void {
  setState(els, 'checking');
  els.dashboard.hidden = true;
  clearGateNotice(els);
  els.signIn.hidden = true;
  els.free.hidden = true;
  showLocked(els, false);
  els.status.textContent = t('dashboardGate.checking');
  els.status.hidden = false;
}

function showForSubscribers(els: GateElements, returnTo: string, language: UiLanguage): void {
  if (els.locked) {
    // A profile page: its locked panel carries Subscribe and Sign in.
    els.locked.querySelector<HTMLAnchorElement>('[data-rm-gate-locked-sign-in]')?.setAttribute('href', signInHref(returnTo));
    showLocked(els, true);
    return;
  }
  showGateNotice(els, 'info', t('dashboardGate.sentence'), { href: SUBSCRIBE_PATH, labelKey: 'dashboardGate.subscribe', testId: 'dashboard-gate-subscribe-link' });
  els.notice.querySelector('a')?.classList.add('rm-button');
  const title = document.createElement('p');
  title.className = 'rm-gate-notice-title';
  title.textContent = t('dashboardGate.title');
  els.notice.querySelector('p')?.before(title);
  els.signIn.replaceChildren(link(signInHref(returnTo), t('dashboardGate.signIn'), 'dashboard-gate-sign-in-link'));
  els.signIn.hidden = false;
  renderFreeLinks(els.free, language);
  els.free.hidden = false;
}

async function showSubscribed(els: GateElements, mount: GateOptions['mount'], returningFromSignIn: boolean): Promise<void> {
  clearGateNotice(els);
  els.dashboard.hidden = false;
  await mount(els.dashboard);
  if (returningFromSignIn) els.heading.focus();
}

/** Show the result's state; resolves with the outcome. */
async function showResult(els: GateElements, result: AccessResult, options: GateOptions, language: UiLanguage, returningFromSignIn: boolean): Promise<GateOutcome> {
  const location = options.location ?? window.location;
  switch (result) {
    case 'subscribed':
      setState(els, 'subscribed');
      await showSubscribed(els, options.mount, returningFromSignIn);
      return 'subscribed';
    case 'signed-out':
    case 'no-subscription':
      setState(els, 'for-subscribers');
      showForSubscribers(els, `${location.pathname}?${GATE_RETURN_QUERY}`, language);
      return 'for-subscribers';
    case 'ended':
      setState(els, 'ended');
      showGateNotice(els, 'info', t(textKey(els, 'ended')), { href: SUBSCRIBE_PATH, labelKey: 'dashboardGate.renew', testId: 'dashboard-gate-renew-link' });
      showLocked(els, true);
      return 'ended';
    default:
      setState(els, 'unavailable');
      showGateNotice(els, 'error', t(textKey(els, 'unavailable')));
      return 'unavailable';
  }
}

/**
 * Run the gate on the page's dashboard section. Resolves `'none'` when the
 * page has no `[data-rm-gate]` section and `'free'` on a free dashboard
 * (without asking for access); otherwise with the state it ended in.
 * Throws when the slug is not a known dashboard or a gate part is missing.
 */
export async function initDashboardGate(root: ParentNode, options: GateOptions): Promise<GateOutcome> {
  const section = root.querySelector<HTMLElement>('[data-rm-gate]');
  if (!section) return 'none';
  if (tierOf(section.getAttribute('data-rm-gate') ?? '') === 'free') return 'free';
  const els = findElements(section);
  const language = options.language ?? currentLanguage();
  applyDirection(els, language);
  showChecking(els);
  // Just back from sign-in, a cached "signed out" is stale: ask afresh.
  const returningFromSignIn = isReturnFromSignIn((options.location ?? window.location).search);
  if (returningFromSignIn) forgetReturnFromSignIn();
  const result = await (options.access ?? (() => readAccess(options.fetchFn ?? defaultFetch, { fresh: returningFromSignIn })))();
  els.status.hidden = true;
  els.status.textContent = '';
  return showResult(els, result, options, language, returningFromSignIn);
}
