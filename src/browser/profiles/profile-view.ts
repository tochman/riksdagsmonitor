/**
 * @module Profiles/ProfileView
 * @description The subscriber part of a profile page (US-0106 U2,
 * ProfileView, US1.5, AC1.5.3), mounted into `#profile-view` by the page
 * entry only after the subscriber gate says "subscribed" (ADR-002).
 *
 * For a member, from the Politician dashboard's prepared file and the
 * Attendance party file, built with text keys by `member-figures.ts`
 * (US-0106 U12); for a minister, from the Ministers dashboard's prepared
 * files, built by `minister-figures.ts` (US-0106 U11, open point 10). A file
 * that does not load gives a failed line and keeps the free figure. It
 * renders, with the dashboard framework's parts and in the board's order:
 * "In short"; the key figures, each with Copy; "Data as of" and the citation
 * line with Copy citation; the comparison bars beside the roles; and, for a
 * member, Latest activity with the Votes tab. The key figures take the place
 * of the free figure. A person who is not in the prepared files gets none of
 * those sections, so nothing appears empty or with placeholder numbers
 * (AC2.1.3); a member still gets Latest activity with the Votes tab.
 *
 * The bars and Latest activity go into the page's own empty slots
 * (`[data-rm-profile-bars]`, `[data-rm-profile-activity]`) so they sit where
 * the board draws them. Everything is built with DOM methods and text nodes;
 * data is never written as HTML.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { defaultFetch, type BillingFetch } from '../billing/api.js';
import { renderValueBars } from '../dashboard-framework/chart.js';
import { copyButton } from '../dashboard-framework/copy.js';
import { formatDataDate } from '../dashboard-framework/data-dates.js';
import { el } from '../dashboard-framework/dom.js';
import { figureDisplay, hasValue } from '../dashboard-framework/model.js';
import { figureCopyText, renderSummary, type QuoteSource } from '../dashboard-framework/parts.js';
import type { Figure, ValueUnit, ViewContext } from '../dashboard-framework/types.js';
import type { ProfileKind } from '../dashboard-views/summaries/profiles.js';
import { currentLanguage, t } from '../i18n/index.js';
import { readMemberFigures } from './member-figures.js';
import { readMinisterFigures } from './minister-figures.js';
import { loadVotes } from './votes-tab.js';

/** The comparison bars of a profile's figures. */
export interface PersonComparison {
  readonly title: string;
  readonly note: string;
  /** The bars' data date; the file's when not given. */
  readonly asOf: string | null;
  readonly unit: ValueUnit;
  readonly bars: ReadonlyArray<{ readonly label: string; readonly value: number | null }>;
}

/** A profile's figures: the summary, key figures and comparison, as the member and minister figures build them. */
export interface PersonFile {
  readonly asOf: string | null;
  readonly summary: string;
  readonly figures: readonly Figure[];
  readonly comparison: PersonComparison | null;
}

export interface ProfileViewOptions {
  /** `#profile-view`, inside the gate's subscriber area. */
  readonly container: HTMLElement;
  readonly kind: ProfileKind;
  readonly personId: string;
  readonly name: string;
  /** The page's site path, `profiles/members/<id>.html`, quoted in copy texts and the citation. */
  readonly path: string;
  readonly fetchFn?: BillingFetch;
  readonly context?: ViewContext;
  /** Where sign-in comes back to; the page by default. */
  readonly returnTo?: string;
}

/** The page part a slot belongs to: the profile page around the container. */
function slot(container: HTMLElement, selector: string): HTMLElement | null {
  const page = container.closest('#profile-basics') ?? container.ownerDocument;
  return page.querySelector<HTMLElement>(selector);
}

/** The key figures with Copy, the date line and the citation with Copy citation, and one polite status line. */
function keyFigures(file: PersonFile, options: ProfileViewOptions, context: ViewContext): HTMLElement {
  const url = `riksdagsmonitor.com/${options.path}`;
  const quote: QuoteSource = { date: file.asOf, url };
  const section = el('section', { class: 'rm-dashboard-key-figures', 'data-rm-part': 'key-figures', 'aria-labelledby': 'profile-figures-heading' });
  const status = el('p', { class: 'rm-copy-status', 'data-rm-part': 'copy-status', role: 'status', 'aria-live': 'polite' });
  section.append(el('h2', { id: 'profile-figures-heading' }, context.text('dashboardFramework.keyFigures')));
  if (file.figures.length > 0) {
    const list = el('dl', { class: 'rm-dashboard-figures rm-profile-figures', 'data-rm-part': 'figures' });
    for (const figure of file.figures) {
      const shown = figureDisplay(figure, context);
      const item = el('div', { class: 'rm-dashboard-figure', 'data-testid': `profile-figure-${figure.key}` });
      item.append(el('dt', {}, figure.label), el('dd', { class: 'rm-dashboard-figure-value' }, shown.value));
      if (shown.reason !== null) item.append(el('dd', { class: 'rm-dashboard-figure-change' }, shown.reason));
      const copy = el('dd', { class: 'rm-dashboard-figure-copy' });
      copy.append(copyButton({
        label: context.text('dashboardFramework.copy.button'),
        ariaLabel: context.text('dashboardFramework.copy.label', { value: shown.value, label: figure.label }),
        testId: 'dashboard-figure-copy',
        text: () => figureCopyText(figure, context, quote),
        announce: (copied) => context.text('dashboardFramework.copy.copiedFigure', { text: copied }),
        status,
        context,
      }));
      item.append(copy);
      list.append(item);
    }
    section.append(list);
  }
  if (file.asOf !== null) {
    section.append(el('p', { class: 'rm-dashboard-figures-date', 'data-rm-part': 'figures-date' },
      context.text('dashboardFramework.asOf.figures', { date: formatDataDate(file.asOf, context.lang) })));
  }
  const cite = file.asOf === null
    ? context.text('profiles.view.citeNoDate', { name: options.name, url })
    : context.text('profiles.view.cite', { name: options.name, date: formatDataDate(file.asOf, context.lang), url });
  const citation = el('div', { class: 'rm-dashboard-citation', 'data-rm-part': 'citation' });
  citation.append(el('p', { class: 'rm-dashboard-citation-text' }, cite), copyButton({
    label: context.text('dashboardFramework.copy.citation'),
    testId: 'dashboard-citation-copy',
    text: () => cite,
    announce: () => context.text('dashboardFramework.copy.copiedCitation'),
    status,
    context,
  }));
  section.append(citation, status);
  return section;
}

/** The comparison bars, with their finding, note and data date, in the bars slot beside the roles. */
function showBars(target: HTMLElement, comparison: PersonComparison, fileDate: string | null, context: ViewContext): void {
  const section = el('section', { class: 'rm-profile-bars-section', 'aria-labelledby': 'profile-bars-heading' });
  section.append(el('h2', { id: 'profile-bars-heading' }, comparison.title));
  if (comparison.note) section.append(el('p', { class: 'rm-profile-bars-note' }, comparison.note));
  const bars = renderValueBars({
    type: 'bar',
    labels: comparison.bars.map((bar) => bar.label),
    series: [{ label: comparison.title, data: comparison.bars.map((bar) => bar.value) }],
    unit: comparison.unit,
    horizontal: true,
    labelHeading: '',
  }, { context });
  section.append(bars.element);
  const date = comparison.asOf ?? fileDate;
  if (date !== null) {
    section.append(el('p', { class: 'rm-profile-chart-date' }, context.text('dashboardFramework.asOf.chart', { date: formatDataDate(date, context.lang) })));
  }
  target.replaceChildren(section);
  target.hidden = false;
}

/** Latest activity with its tabs; in U2 a member's Votes tab, the only tab. */
function showActivity(target: HTMLElement, options: ProfileViewOptions, context: ViewContext): void {
  const head = el('div', { class: 'rm-profile-activity-head' });
  const group = el('div', { class: 'rm-profile-tabs', role: 'group', 'aria-label': context.text('profiles.view.show') });
  const votes = el('button', { type: 'button', class: 'rm-profile-tab', 'aria-pressed': 'true', 'aria-controls': 'profile-votes', 'data-testid': 'profile-tab-votes' },
    context.text('profiles.view.tabs.votes'));
  group.append(votes);
  head.append(el('h2', { id: 'profile-activity-heading' }, context.text('profiles.view.activity')), group);
  const panel = el('div', { id: 'profile-votes', class: 'rm-profile-activity-panel', 'data-rm-profile-votes': '' });
  const section = el('section', { class: 'rm-profile-activity-section', 'aria-labelledby': 'profile-activity-heading' });
  section.append(head, panel);
  target.replaceChildren(section);
  target.hidden = false;
  void loadVotes({ panel, personId: options.personId, context, fetchFn: options.fetchFn, returnTo: options.returnTo ?? options.path });
}

/** Mount ProfileView into its container; resolves when the figures have been read and drawn. */
export async function mountProfileView(options: ProfileViewOptions): Promise<void> {
  const context: ViewContext = options.context ?? { text: (key, values) => t(key, values), lang: currentLanguage() };
  const fetchFn = options.fetchFn ?? defaultFetch;
  const { container } = options;
  container.setAttribute('aria-busy', 'true');
  const parts: HTMLElement[] = [];
  const read = options.kind === 'minister'
    ? await readMinisterFigures(fetchFn, options.personId, context)
    : await readMemberFigures(fetchFn, options.personId, context);
  const file = read.ok ? read.file : null;
  if (!read.ok) parts.push(el('p', { class: 'rm-profile-failed', role: 'alert' }, context.text(`profiles.${options.kind}.failed`)));
  if (file) {
    if (file.summary) parts.push(renderSummary(file.summary, context, 'profile-summary-heading'));
    if (file.figures.length > 0) parts.push(keyFigures(file, options, context));
    const free = slot(container, '[data-rm-profile-free]');
    if (free && file.figures.some((figure) => hasValue(figure.value) || figure.reason)) free.hidden = true;
    const bars = slot(container, '[data-rm-profile-bars]');
    if (bars && file.comparison) showBars(bars, file.comparison, file.asOf, context);
  }
  container.replaceChildren(...parts);
  container.removeAttribute('aria-busy');
  const activity = slot(container, '[data-rm-profile-activity]');
  if (activity && options.kind === 'member') showActivity(activity, { ...options, fetchFn }, context);
}
