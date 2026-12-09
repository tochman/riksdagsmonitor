/**
 * @module DashboardViews/AttendanceMember
 * @description "How often was one member present?" (US-0106 U4, US3.1,
 * AC3.1.3, AC3.1.4): the member lookup in its own "More charts" section on
 * the Attendance page. A text field with every member's name as a
 * suggestion, a button and a live result line, as before (U5), now over
 * `attendance-members.csv`: every member of the member risk summary (410),
 * with attendance in the last year, 100 − the annual absence rate, shown as
 * the whole percent the member's profile shows (U2). A member with no
 * recorded votes in the last year is told so, never shown as 0 % or 100 %
 * (FR2.4); an unknown name gets "Pick a name from the list".
 *
 * A lookup is not a chart, so the section is drawn here rather than by
 * `renderDashboard`, with the framework's own parts: the page's heading and
 * line stay in place, the loading placeholder, the failed state with Try
 * again, the no-data line and the data date under it (FR1.4, FR1.6). The
 * data date is the file's: the newest `latest_violation_date`, as on the
 * profile.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { dataDateFor, formatDataDate, loadDataDates, type DataDates } from '../dashboard-framework/data-dates.js';
import { el, findLead, replaceAfterHeading } from '../dashboard-framework/dom.js';
import { downloadPath, loadTables } from '../dashboard-framework/load.js';
import { failedBox, loadingBars } from '../dashboard-framework/parts.js';
import type { CsvSource, EmptyResult, LoadedTables, LoadResult, Translate, ViewContext } from '../dashboard-framework/types.js';
import { partyLabel } from './existing/common.js';
import { show, viewKey } from './shared.js';
import { SUMMARY_SOURCES, parseAttendanceMembersSummary, type AttendanceMember } from './summaries.js';

const ID = 'attendance-member';
const key = (name: string): string => viewKey(ID, name);

/** The members, sorted by last name, then first name. */
export interface MemberData {
  readonly members: readonly AttendanceMember[];
}

/** What the lookup offers: every member's name as a suggestion, and the answer for a name. */
export interface MemberLookup {
  readonly empty?: false;
  readonly suggestions: readonly string[];
  lookUp(query: string): string;
}

/** The lookup's definition: its file, how the file is read and what it offers. */
export interface MemberLookupView {
  readonly id: string;
  readonly slug: string;
  readonly sources: Readonly<Record<string, CsvSource>>;
  prepare(tables: LoadedTables): MemberData;
  build(data: MemberData, context: ViewContext): MemberLookup | EmptyResult;
}

function fullName(member: AttendanceMember): string {
  return `${member.firstName} ${member.lastName}`.trim();
}

/** How a member is listed: `First Last (Party)`, with members outside a party named as such. */
export function memberLabel(member: AttendanceMember, text: Translate): string {
  return member.party ? `${fullName(member)} (${partyLabel(member.party, text)})` : fullName(member);
}

function normalise(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('sv');
}

/** What the lookup says for a name: the member's attendance in the last year, no recorded votes, or pick from the list. */
export function lookUpMember(data: MemberData, query: string, context: ViewContext): string {
  const { text } = context;
  const wanted = normalise(query);
  const member = wanted === '' ? undefined
    : data.members.find((m) => normalise(memberLabel(m, text)) === wanted || normalise(fullName(m)) === wanted);
  if (!member) return text(key('memberUnknown'));
  if (member.presentShare === null || member.votes === null || member.votes <= 0) {
    return text(key('memberNone'), { name: fullName(member) });
  }
  return text(key('member'), {
    name: fullName(member),
    party: partyLabel(member.party, text),
    share: show(context, Math.round(member.presentShare), 'percent'),
  });
}

function prepare(tables: LoadedTables): MemberData {
  const members = parseAttendanceMembersSummary(tables.members ?? [])
    .sort((a, b) => a.lastName.localeCompare(b.lastName, 'sv') || a.firstName.localeCompare(b.firstName, 'sv'));
  return { members };
}

function build(data: MemberData, context: ViewContext): MemberLookup | EmptyResult {
  if (data.members.length === 0) return { empty: true };
  return {
    suggestions: data.members.map((m) => memberLabel(m, context.text)),
    lookUp: (query) => lookUpMember(data, query, context),
  };
}

/** The member lookup of the Attendance page. */
export const attendanceMemberView: MemberLookupView = {
  id: ID,
  slug: 'attendance',
  sources: { members: SUMMARY_SOURCES.attendanceMembers },
  prepare,
  build,
};

/** The lookup form: label, text field with the suggestions, button and live result line. */
function lookupForm(lookup: MemberLookup, text: Translate): HTMLElement {
  const form = el('form', { class: 'rm-dashboard-lookup', 'data-testid': 'attendance-member-form' });
  const input = el('input', {
    id: 'rm-attendance-member', type: 'text', autocomplete: 'off', list: 'rm-attendance-members', 'data-testid': 'attendance-member-input',
  });
  const button = el('button', { type: 'submit', 'data-testid': 'attendance-member-submit' }, text(key('lookupButton')));
  const list = el('datalist', { id: 'rm-attendance-members' });
  for (const name of lookup.suggestions) list.append(el('option', { value: name }));
  const output = el('p', { class: 'rm-dashboard-lookup-result', 'aria-live': 'polite', 'data-testid': 'attendance-member-result' });
  const row = el('div', { class: 'rm-dashboard-lookup-row' });
  row.append(input, button);
  form.append(el('label', { for: input.id }, text(key('lookupLabel'))), row, list, output);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    output.textContent = lookup.lookUp(input.value);
  });
  return form;
}

/** What the page passes to {@link renderMemberLookup}. */
export interface MemberLookupOptions {
  readonly text: Translate;
  readonly lang: string;
  /** Loads the file; defaults to {@link loadTables}. */
  readonly load?: (sources: Readonly<Record<string, CsvSource>>) => Promise<LoadResult>;
  /** Loads the dates file; defaults to the page's one shared load of `data-dates.json`. */
  readonly loadDates?: () => Promise<DataDates | null>;
}

/**
 * Draw the member lookup into its section, under the page's heading and
 * line: the loading placeholder, then the form, the no-data line or the
 * failed state with Try again, and the data date under it in every state.
 */
export async function renderMemberLookup(container: HTMLElement, options: MemberLookupOptions): Promise<void> {
  const { text, lang } = options;
  const context: ViewContext = { text, lang };
  const view = attendanceMemberView;
  const heading = container.querySelector<HTMLElement>('[data-rm-part="heading"]') ?? el('h2', { 'data-rm-part': 'heading' }, text(key('title')));
  const lead = findLead(container);
  const status = el('p', { class: 'rm-dashboard-status', 'data-rm-part': 'status', 'aria-live': 'polite', role: 'status' });
  const dateLine = el('p', { class: 'rm-dashboard-date', 'data-rm-part': 'data-date' });
  dateLine.hidden = true;
  const display = (...nodes: Node[]): void => replaceAfterHeading(container, heading, lead, [...nodes, dateLine]);

  void (options.loadDates ?? (() => loadDataDates()))().then((dates) => {
    const date = dataDateFor(dates, downloadPath(view.sources));
    dateLine.hidden = date === null;
    dateLine.textContent = date === null ? '' : text('dashboardFramework.asOf.chart', { date: formatDataDate(date, lang) });
  }, (error: unknown) => console.warn('Attendance member lookup: data dates not read:', error));

  const start = async (): Promise<void> => {
    container.setAttribute('aria-busy', 'true');
    status.textContent = text('dashboardFramework.loading');
    display(status, loadingBars());
    const outcome = await (options.load ?? ((sources) => loadTables(sources)))(view.sources);
    container.removeAttribute('aria-busy');
    if (!outcome.ok) {
      status.textContent = text('dashboardFramework.loadError');
      const retry = el('button', { type: 'button', class: 'rm-button', 'data-testid': 'dashboard-retry' }, text('dashboardFramework.retry'));
      retry.addEventListener('click', () => {
        retry.disabled = true;
        void start();
      });
      display(status, failedBox(context, retry));
      return;
    }
    const lookup = view.build(view.prepare(outcome.tables), context);
    status.textContent = lookup.empty ? text('dashboardFramework.noData') : '';
    display(status, ...(lookup.empty ? [] : [lookupForm(lookup, text)]));
  };
  await start();
}
