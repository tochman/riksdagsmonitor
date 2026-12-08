/**
 * @module DashboardFramework/Drill
 * @description The drill-down panel under the main chart (US-0106 U1,
 * US1.2, FR1.5, FR6.5; accessibility checks A5, A9, A10, A11, A18). One panel
 * per chart, always in the page (hidden while closed) so every bar button's
 * `aria-controls` names it. Picking a bar opens the panel for that bar, marks
 * the bar pressed and moves focus to the panel heading; picking the same bar
 * closes it, and another bar replaces it. Close and Escape return focus to the
 * bar. The panel has its own states: loading (busy, with a status line),
 * failed (an alert with Try again, which reloads only the panel) and nothing
 * behind the value (with the reason). A failure never touches the chart. An
 * item is a link only when the view gives it a destination. A bar's items
 * load on its first pick and are kept for the next.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { alertIcon, el, placeholder } from './dom.js';
import type { DrillBar, DrillItems, DrillSpec, ViewContext } from './types.js';

/** Where a reader can get the raw data when the items fail. */
const OPEN_DATA_PATH = '/open-data/';

/** A chart's drill-down panel. */
export interface DrillPanel {
  /** The panel section; put it under the chart. */
  readonly element: HTMLElement;
  /** Open the panel for `bar`, or close it when `button` is the bar already open. */
  toggle(button: HTMLButtonElement, bar: DrillBar): void;
}

/** A drill-down panel for `spec`, with the element id `id`. */
export function createDrillPanel(spec: DrillSpec, context: ViewContext, id: string): DrillPanel {
  const { text } = context;
  const headingId = `${id}-heading`;
  const element = el('section', { id, class: 'rm-drill', 'data-rm-part': 'drill', 'aria-labelledby': headingId });
  element.hidden = true;
  const heading = el('h3', { id: headingId, tabindex: '-1', class: 'rm-drill-heading' });
  const close = el('button', { type: 'button', class: 'rm-drill-close', 'data-testid': 'dashboard-drill-close' },
    text('dashboardFramework.drill.close'));
  const header = el('div', { class: 'rm-drill-header' });
  header.append(heading, close);
  const body = el('div', { class: 'rm-drill-body' });
  element.append(header, body);

  const cache = new Map<number, DrillItems>();
  let open: { button: HTMLButtonElement; bar: DrillBar } | null = null;
  let token = 0;

  const showLoading = (): void => {
    element.setAttribute('aria-busy', 'true');
    body.replaceChildren(
      placeholder(3, 'rm-drill-placeholder'),
      el('p', { class: 'rm-drill-status', role: 'status' }, text('dashboardFramework.drill.loading', { what: spec.what })),
    );
  };

  const showItems = (result: DrillItems): void => {
    element.setAttribute('aria-busy', 'false');
    if (result.items.length === 0) {
      const empty = el('div', { class: 'rm-drill-empty' });
      const title = el('p');
      title.append(el('strong', {}, text('dashboardFramework.drill.emptyTitle')));
      empty.append(title, el('p', { class: 'rm-drill-why' }, result.why ?? text('dashboardFramework.drill.emptyWhy')));
      body.replaceChildren(empty);
      return;
    }
    const nodes: Node[] = [];
    if (result.more) nodes.push(el('p', { class: 'rm-drill-more' }, result.more));
    const list = el('ul', { class: 'rm-drill-items', 'data-testid': 'dashboard-drill-items' });
    for (const item of result.items) {
      const li = el('li', { class: 'rm-drill-item' });
      li.append(
        item.href ? el('a', { href: item.href, class: 'rm-drill-name' }, item.name) : el('span', { class: 'rm-drill-name' }, item.name),
        el('span', { class: 'rm-drill-detail' }, item.detail),
      );
      list.append(li);
    }
    nodes.push(list);
    if (spec.link) {
      const p = el('p', { class: 'rm-drill-link' });
      p.append(el('a', { href: spec.link.href, 'data-testid': 'dashboard-drill-full-list' }, spec.link.text));
      nodes.push(p);
    }
    body.replaceChildren(...nodes);
  };

  const showFailed = (bar: DrillBar): void => {
    element.setAttribute('aria-busy', 'false');
    const alert = el('div', { class: 'rm-drill-failed', role: 'alert' });
    const message = el('p', { class: 'rm-drill-failed-message' });
    const words = el('span');
    words.append(el('strong', {}, text('dashboardFramework.drill.failedTitle')), ` ${text('dashboardFramework.drill.failedBody')}`);
    message.append(alertIcon(), words);
    const retry = el('button', { type: 'button', class: 'rm-button', 'data-testid': 'dashboard-drill-retry' },
      text('dashboardFramework.retry'));
    retry.addEventListener('click', () => {
      // The button goes with the failed state; focus goes back to the heading, never lost.
      heading.focus();
      load(bar);
    });
    const actions = el('div', { class: 'rm-drill-actions' });
    actions.append(retry, el('a', { href: OPEN_DATA_PATH, 'data-testid': 'dashboard-drill-open-data' },
      text('dashboardFramework.drill.openData')));
    alert.append(message, actions);
    body.replaceChildren(alert);
  };

  function load(bar: DrillBar): void {
    const current = ++token;
    const cached = cache.get(bar.index);
    if (cached) {
      showItems(cached);
      return;
    }
    showLoading();
    let pending: Promise<DrillItems>;
    try {
      pending = spec.load(bar);
    } catch (error) {
      pending = Promise.reject(error);
    }
    pending.then((result) => {
      if (current !== token) return;
      cache.set(bar.index, result);
      showItems(result);
    }, (error: unknown) => {
      if (current !== token) return;
      console.warn(`Drill-down items for ${bar.label} could not be loaded:`, error);
      showFailed(bar);
    });
  }

  const hide = (returnFocus: boolean): void => {
    if (!open) return;
    token++;
    const { button } = open;
    open = null;
    button.setAttribute('aria-pressed', 'false');
    element.hidden = true;
    element.removeAttribute('aria-busy');
    body.replaceChildren();
    if (returnFocus) button.focus();
  };

  const show = (button: HTMLButtonElement, bar: DrillBar): void => {
    open?.button.setAttribute('aria-pressed', 'false');
    open = { button, bar };
    button.setAttribute('aria-pressed', 'true');
    heading.textContent = text('dashboardFramework.drill.heading', { bar: bar.label, title: spec.title });
    element.hidden = false;
    heading.focus();
    load(bar);
  };

  close.addEventListener('click', () => hide(true));
  element.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      hide(true);
    }
  });

  return {
    element,
    toggle(button, bar) {
      if (open?.button === button) hide(true);
      else show(button, bar);
    },
  };
}
