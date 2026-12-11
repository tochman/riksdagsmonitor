/**
 * @file tests/dashboard-views/attendance-member.test.ts
 * @description "How often was one member present?" (US-0106 U4, US3.1,
 * AC3.1.3, AC3.1.4): the member lookup in its own "More charts" section on
 * the Attendance page. It reads `attendance-members.csv`, every member of
 * the member risk summary, and says how often a member was present in the
 * last year (100 − the annual absence rate, the figure the member's profile
 * shows, as a whole percent). A member with no recorded votes is told so,
 * never shown as 0 % or 100 % (FR2.4); an unknown name gets "Pick a name from
 * the list". The section's data date is the file's. Names are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import type { LoadedTables, LoadResult, ViewContext } from '../../src/browser/dashboard-framework/types.js';
import {
  attendanceMemberView,
  renderMemberLookup,
  type MemberLookup,
} from '../../src/browser/dashboard-views/attendance-member.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };
const HEADER = 'person_id,first_name,last_name,party,votes,present_share';

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

/** Out of order on purpose; Cecilia Berg sits for no party and had no votes in the last year. */
const TABLES: LoadedTables = {
  members: rows(HEADER, [
    '0100000000002,Bo,Ågren,M,971,79.92',
    '0100000000003,Cecilia,Berg,-,0,',
    '0100000000001,Anna,Andersson,S,37,89.19',
  ]),
};

/**
 * The profile index (US-0106 U12): Anna has a member profile; Bo is in it only
 * as a minister, so he has no member profile; Cecilia is not in it.
 */
const PROFILES = rows('kind,person_id,path,name,party,role_code,ministry_code,since,days,free_value,free_reason,free_as_of', [
  'member,0100000000001,profiles/members/0100000000001.html,Anna Andersson,S,,,,1434,89.19,,2026-08-29',
  'minister,0100000000002,profiles/ministers/0100000000002.html,Bo Ågren,M,Statsråd,Finansdepartementet,2025-09-09,355,5,,2026-08-30',
]);

const data = attendanceMemberView.prepare(TABLES);

function lookup(): MemberLookup {
  const result = attendanceMemberView.build(data, CONTEXT);
  if (result.empty) throw new Error('no data');
  return result;
}

const DATES = parseDataDates({ files: { 'attendance-members.csv': { asOf: '2026-08-29', source: 'x.csv', rule: 'newest-record' } } });

/** The section as the page has it: the board's question and line, then the loading line. */
async function render(load: () => Promise<LoadResult> = async () => ({ ok: true, tables: TABLES })): Promise<HTMLElement> {
  const section = document.createElement('section');
  section.setAttribute('data-rm-dashboard-view', 'attendance-member');
  section.innerHTML = '<h2 data-rm-part="heading">How often was one member present?</h2>'
    + '<p class="rm-dashboard-lead" data-rm-part="lead">Look up any member by name.</p>'
    + '<p class="rm-dashboard-status">Loading the data…</p>';
  document.body.append(section);
  await renderMemberLookup(section, { text: CONTEXT.text, lang: 'en', load, loadDates: async () => DATES });
  return section;
}

/** Type `name` into the lookup and send it, as a reader would. */
function ask(section: HTMLElement, name: string): string {
  const input = section.querySelector<HTMLInputElement>('[data-testid="attendance-member-input"]')!;
  input.value = name;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  section.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return section.querySelector('[data-testid="attendance-member-result"]')?.textContent ?? '';
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('attendanceMemberView — how often was one member present', () => {
  it('suggests every member in the file, sorted by last name', async () => {
    expect(lookup().suggestions).toEqual(['Anna Andersson (S)', 'Cecilia Berg (No party)', 'Bo Ågren (M)']);
    const section = await render();
    const options = [...section.querySelectorAll('datalist#rm-attendance-members option')].map((o) => o.getAttribute('value'));
    expect(options).toEqual(['Anna Andersson (S)', 'Cecilia Berg (No party)', 'Bo Ågren (M)']);
  });

  it('says how often a known member was present in the last year, with the party, in a live result line', async () => {
    const section = await render();
    expect(ask(section, 'Anna Andersson (S)')).toBe('Anna Andersson (S) was present for 89% of votes in the last year.');
    expect(section.querySelector('[data-testid="attendance-member-result"]')?.getAttribute('aria-live')).toBe('polite');
    expect(lookup().lookUp('  bo   ågren ')).toBe('Bo Ågren (M) was present for 80% of votes in the last year.');
  });

  it('says a member with no recorded votes has none, never 0 % or 100 % (FR2.4)', () => {
    expect(lookup().lookUp('Cecilia Berg (No party)')).toBe('No recorded votes for Cecilia Berg in the last year.');
  });

  it('asks for a name from the list when the name is unknown', async () => {
    const section = await render();
    expect(ask(section, 'Nobody Of That Name')).toBe('No member by that name. Pick a name from the list.');
    expect(lookup().lookUp('')).toBe('No member by that name. Pick a name from the list.');
  });

  it('keeps the board\'s question as the section title, and shows the failed state with Try again when the file does not load', async () => {
    expect(CONTEXT.text('dashboardViews.attendanceMember.title')).toBe('How often was one member present?');
    expect(CONTEXT.text('dashboardViews.attendanceMember.lead')).toBe('Look up any member by name and see their attendance in the last year.');
    const section = await render(async () => ({ ok: false, reason: 'HTTP 500', file: '/cia-data/summaries/attendance-members.csv' }));
    expect(section.querySelector('[data-rm-part="heading"]')?.textContent).toBe('How often was one member present?');
    expect(section.querySelector('[data-rm-part="status"]')?.textContent).toBe('The data could not be loaded. Try again.');
    expect(section.querySelector('form')).toBeNull();
    const retry = section.querySelector<HTMLButtonElement>('[data-testid="dashboard-retry"]')!;
    expect(retry).not.toBeNull();
    expect(attendanceMemberView.build(attendanceMemberView.prepare({ members: [] }), CONTEXT)).toEqual({ empty: true });
  });

  it('names a member who has a profile page as a link to it (AC11.2.5)', async () => {
    const section = await render(async () => ({ ok: true, tables: { ...TABLES, profiles: PROFILES } }));
    expect(ask(section, 'Anna Andersson (S)')).toBe('Anna Andersson (S) was present for 89% of votes in the last year.');
    const link = section.querySelector<HTMLAnchorElement>('[data-testid="attendance-member-result"] a');
    expect(link?.textContent).toBe('Anna Andersson');
    expect(link?.getAttribute('href')).toBe('../profiles/members/0100000000001.html');
    expect(link?.getAttribute('data-testid')).toBe('attendance-member-profile-link');
  });

  it('keeps a member without a profile page (a former member) as plain text, and a minister\'s page is not a member profile', async () => {
    const section = await render(async () => ({ ok: true, tables: { ...TABLES, profiles: PROFILES } }));
    expect(ask(section, 'Bo Ågren (M)')).toBe('Bo Ågren (M) was present for 80% of votes in the last year.');
    expect(section.querySelector('[data-testid="attendance-member-result"] a')).toBeNull();
    const noIndex = await render();
    ask(noIndex, 'Anna Andersson (S)');
    expect(noIndex.querySelector('[data-testid="attendance-member-result"] a')).toBeNull();
  });

  it('dates the section with the file\'s data date', async () => {
    const section = await render();
    expect(section.querySelector('[data-rm-part="data-date"]')?.textContent).toBe('Data as of August 29, 2026.');
    expect(section.getAttribute('aria-busy')).toBeNull();
  });
});
