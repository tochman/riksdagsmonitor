/**
 * @module DashboardFramework/Parts
 * @description The parts of the dashboard section around the chart
 * (US-0106 U1, US1.1, FR1.2, FR1.3, FR1.4): the "In short" box, the key
 * figures (with Copy on subscriber views), the "Data as of" line and the
 * citation line with Copy citation, and the texts a reader quotes from them.
 * Every date is the newest record date of the data shown, in the page
 * language; without a known date the date is left out, never replaced by
 * today's.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { copyButton } from './copy.js';
import { formatDataDate } from './data-dates.js';
import { alertIcon, el, fileName, placeholder } from './dom.js';
import { figureDisplay, formatChange, type ResolvedFigure } from './model.js';
import type { CsvSource, Figure, ViewContext } from './types.js';

/** Dashboard pages that sit at the site root rather than under `dashboards/`. */
const ROOT_PAGES: Readonly<Record<string, string>> = { politician: 'politician-dashboard.html' };

/** The address of a dashboard page, as quoted in copy and citation texts. */
export function dashboardUrl(slug: string): string {
  return `riksdagsmonitor.com/${ROOT_PAGES[slug] ?? `dashboards/${slug}.html`}`;
}

/** Where a quoted text points, and the data date it gives (`null`: left out). */
export interface QuoteSource {
  readonly date: string | null;
  readonly url: string;
}

/** "<value> <label>, data as of <date>. Source: CIA open data, <url>"; without the date when there is none. */
export function figureCopyText(figure: Figure, context: ViewContext, source: QuoteSource): string {
  const values = { value: figureDisplay(figure, context).value, label: figure.label, url: source.url };
  if (source.date === null) return context.text('dashboardFramework.copyText.noDate', values);
  return context.text('dashboardFramework.copyText.figure', { ...values, date: formatDataDate(source.date, context.lang) });
}

/** "How to cite this: Riksdagsmonitor, “<name>” dashboard, data as of <date>, <url>". */
export function citationText(context: ViewContext, source: QuoteSource & { readonly name: string }): string {
  const values = { name: source.name, url: source.url };
  if (source.date === null) return context.text('dashboardFramework.cite.noDate', values);
  return context.text('dashboardFramework.cite.line', { ...values, date: formatDataDate(source.date, context.lang) });
}

/** Where a reader can get the raw data when a chart's data fails. */
const OPEN_DATA_PATH = '/open-data/';

/** The chart's loading state: placeholder bars, hidden from assistive technology (FR1.6). */
export function loadingBars(): HTMLElement {
  return placeholder(5, 'rm-dashboard-placeholder');
}

/**
 * The chart's failed state (FR1.6, AC1.3.2): an alert saying the rest of the
 * page still works, with Try again and the open data page.
 */
export function failedBox(context: ViewContext, retry: HTMLButtonElement): HTMLElement {
  const box = el('div', { class: 'rm-dashboard-failed', role: 'alert' });
  const message = el('p', { class: 'rm-dashboard-failed-message' });
  message.append(alertIcon(), el('span', {}, context.text('dashboardFramework.failed.hint')));
  const actions = el('div', { class: 'rm-dashboard-failed-actions' });
  actions.append(retry, el('a', { href: OPEN_DATA_PATH, 'data-testid': 'dashboard-open-data' },
    context.text('dashboardFramework.failed.openData')));
  box.append(message, actions);
  return box;
}

/**
 * "What this shows" beside the chart, with a link to the full export when the
 * view reads a summary of it (U5 Step 17a; moved here from `render.ts`).
 */
export function renderExplainer(explainer: string, fullSource: CsvSource | undefined, context: ViewContext): HTMLElement {
  const aside = el('aside', { class: 'rm-dashboard-explainer', 'data-rm-part': 'explainer' });
  aside.append(el('h2', {}, context.text('dashboardFramework.explainerHeading')), el('p', {}, explainer));
  if (fullSource) {
    // The download below is the summary the view reads; this is every row it was built from.
    const full = el('p', { class: 'rm-dashboard-full-data' });
    full.append(el('a', { href: fullSource.path, download: fileName(fullSource.path), 'data-testid': 'dashboard-full-data' },
      context.text('dashboardFramework.fullData')));
    aside.append(full);
  }
  return aside;
}

/** The "In short" box: a section labelled by its heading, holding the view's summary (FR1.2). */
export function renderSummary(summary: string, context: ViewContext, id: string): HTMLElement {
  // Not `rm-dashboard-summary`: that class is the page's own summary under its h1.
  const section = el('section', { class: 'rm-dashboard-in-short', 'data-rm-part': 'summary', 'aria-labelledby': id });
  section.append(el('h2', { id }, context.text('dashboardFramework.inShort')), el('p', {}, summary));
  return section;
}

/**
 * The key figures as a description list, each with its value (or "n/a" and
 * why) and its change; `copy` adds a button to each. `null` when there are none.
 */
export function renderFigures(
  figures: readonly ResolvedFigure[],
  context: ViewContext,
  copy?: (figure: ResolvedFigure) => HTMLElement,
): HTMLElement | null {
  if (figures.length === 0) return null;
  const list = el('dl', { class: 'rm-dashboard-figures', 'data-rm-part': 'figures' });
  for (const figure of figures) {
    const item = el('div', { class: 'rm-dashboard-figure', 'data-testid': `dashboard-figure-${figure.key}` });
    const shown = figureDisplay(figure, context);
    item.append(
      el('dt', {}, figure.label),
      el('dd', { class: 'rm-dashboard-figure-value' }, shown.value),
      el('dd', { class: 'rm-dashboard-figure-change' }, shown.reason
        ?? formatChange(figure.value, figure.previous, figure.unit, context.text, context.lang)),
    );
    if (copy) {
      const cell = el('dd', { class: 'rm-dashboard-figure-copy' });
      cell.append(copy(figure));
      item.append(cell);
    }
    list.append(item);
  }
  return list;
}

/** What the key figures block needs besides its figures. */
export interface KeyFiguresOptions {
  readonly context: ViewContext;
  /** Prefix for the block's element ids. */
  readonly id: string;
  /** The dashboard's name, for the citation. */
  readonly name: string;
  /** The dashboard's address, for the copy texts and the citation. */
  readonly url: string;
  /** The data date known now (it may arrive after the block is drawn). */
  readonly date: () => string | null;
}

/** The key figures block of a subscriber view, with its date line and citation kept up to date. */
export interface KeyFiguresBlock {
  readonly element: HTMLElement;
  /** Show the data date (or leave it out) in the date line and the citation. */
  setDate(date: string | null): void;
}

/**
 * The key figures with Copy, then "Data as of <date>. Source: CIA open data"
 * and "How to cite this" with Copy citation, and one polite status line that
 * says what was copied (FR1.3, refined mockups Q6).
 */
export function renderKeyFigures(figures: readonly ResolvedFigure[], options: KeyFiguresOptions): KeyFiguresBlock {
  const { context, id } = options;
  const section = el('section', { class: 'rm-dashboard-key-figures', 'data-rm-part': 'key-figures', 'aria-labelledby': `${id}-heading` });
  const status = el('p', { class: 'rm-copy-status', 'data-rm-part': 'copy-status', role: 'status', 'aria-live': 'polite' });
  const quote = (): QuoteSource => ({ date: options.date(), url: options.url });
  const list = renderFigures(figures, context, (figure) => copyButton({
    label: context.text('dashboardFramework.copy.button'),
    ariaLabel: context.text('dashboardFramework.copy.label', { value: figureDisplay(figure, context).value, label: figure.label }),
    testId: 'dashboard-figure-copy',
    text: () => figureCopyText(figure, context, quote()),
    announce: (copied) => context.text('dashboardFramework.copy.copiedFigure', { text: copied }),
    status,
    context,
  }));
  const dateLine = el('p', { class: 'rm-dashboard-figures-date', 'data-rm-part': 'figures-date' });
  const citationLine = el('p', { class: 'rm-dashboard-citation-text' });
  const citation = el('div', { class: 'rm-dashboard-citation', 'data-rm-part': 'citation' });
  citation.append(citationLine, copyButton({
    label: context.text('dashboardFramework.copy.citation'),
    testId: 'dashboard-citation-copy',
    text: () => citationText(context, { ...quote(), name: options.name }),
    announce: () => context.text('dashboardFramework.copy.copiedCitation'),
    status,
    context,
  }));
  section.append(el('h2', { id: `${id}-heading` }, context.text('dashboardFramework.keyFigures')));
  if (list) section.append(list);
  section.append(citation, status);

  const setDate = (date: string | null): void => {
    citationLine.textContent = citationText(context, { date, url: options.url, name: options.name });
    if (date === null) {
      dateLine.remove();
      return;
    }
    dateLine.textContent = context.text('dashboardFramework.asOf.figures', { date: formatDataDate(date, context.lang) });
    if (dateLine.parentNode !== section) citation.before(dateLine);
  };
  setDate(options.date());
  return { element: section, setDate };
}
