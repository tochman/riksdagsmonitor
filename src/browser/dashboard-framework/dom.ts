/**
 * @module DashboardFramework/Dom
 * @description The small DOM helpers the dashboard framework's parts share
 * (US-0106 U1), and the section's heading and lead handling moved here from
 * `render.ts` (U5 Step 17b). Everything is built with DOM methods and text
 * nodes; data is never written as HTML.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** A new element with attributes and, when given, its text. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Readonly<Record<string, string>> = {},
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

/** The file name at the end of a site path, for a download link. */
export function fileName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

/**
 * The section's heading: the page's own static `h1` or `h2` when it has one
 * (Step 17b; an `h2` under the page's name on Direction A pages, US-0405 U5),
 * otherwise a new `h1`. The static heading paints with the page, before any
 * data, and the finding is later written into that same element, so the
 * browser never sees a second, later heading as the largest paint (NFR2).
 * Its `data-i18n` key is dropped, so the page translator cannot write the
 * title back over the finding; the framework translates its texts itself.
 */
export function adoptHeading(container: HTMLElement, fallbackId: string, title: string): HTMLElement {
  const existing = container.querySelector<HTMLElement>(':scope > h1, :scope > h2[data-rm-part="heading"]');
  const heading = existing ?? el('h1', { id: fallbackId }, title);
  if (!heading.id) heading.id = fallbackId;
  heading.setAttribute('data-rm-part', 'heading');
  heading.setAttribute('data-testid', 'dashboard-finding');
  heading.removeAttribute('data-i18n');
  return heading;
}

/**
 * The page's static lead sentence (`p[data-rm-part="lead"]`) that follows the
 * heading, or `null` when the page has none. It paints with the page and
 * keeps its `data-i18n` key, so the page translator translates it.
 */
export function findLead(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>(':scope > p[data-rm-part="lead"]');
}

/**
 * Make `heading` the section's first element, then the static `lead` when
 * there is one, and `nodes` the rest, without taking the heading or the lead
 * out of the page when they are already there.
 */
export function replaceAfterHeading(
  container: HTMLElement,
  heading: HTMLElement,
  lead: HTMLElement | null,
  nodes: readonly Node[],
): void {
  if (heading.parentNode !== container) container.prepend(heading);
  while (heading.previousSibling) heading.previousSibling.remove();
  const last = lead && lead.parentNode === container ? lead : heading;
  if (last === lead) {
    while (heading.nextSibling && heading.nextSibling !== lead) heading.nextSibling.remove();
  }
  while (last.nextSibling) last.nextSibling.remove();
  container.append(...nodes);
}

/** An inline SVG icon of `paths`, hidden from assistive technology (its button has a name). */
function icon(shapes: readonly (readonly [string, Readonly<Record<string, string>>])[]): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [name, value] of Object.entries({
    'aria-hidden': 'true', focusable: 'false', width: '16', height: '16', viewBox: '0 0 24 24',
    fill: 'none', stroke: 'currentColor', 'stroke-width': '2', class: 'rm-icon',
  })) svg.setAttribute(name, value);
  for (const [tag, attrs] of shapes) {
    const shape = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) shape.setAttribute(name, value);
    svg.append(shape);
  }
  return svg;
}

/** The Copy icon of the refined boards: two overlapping squares. */
export function copyIcon(): SVGSVGElement {
  return icon([['rect', { x: '8', y: '8', width: '12', height: '12' }], ['path', { d: 'M16 8V4H4v12h4' }]]);
}

/** The failed-state icon of the refined boards: a circle with an exclamation mark. */
export function alertIcon(): SVGSVGElement {
  return icon([['circle', { cx: '12', cy: '12', r: '10' }], ['path', { d: 'M12 7v6M12 16.5v.5' }]]);
}

/** Three to five grey placeholder lines that pulse while data loads (only without reduced motion, in CSS). */
export function placeholder(lines: number, className: string): HTMLElement {
  const box = el('div', { class: className, 'aria-hidden': 'true' });
  for (let i = 0; i < lines; i++) box.append(el('span', { class: 'rm-placeholder-line rm-pulse' }));
  return box;
}
