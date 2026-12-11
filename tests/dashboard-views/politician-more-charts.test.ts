/**
 * @file tests/dashboard-views/politician-more-charts.test.ts
 * @description The three "More charts" on the Politician page (US-0106 U12,
 * US11.1, AC11.1.5), each in its own framework section with the board's
 * question as its title: serving members by documents written in the last
 * year, in fixed bands (0, 1–9, 10–24, 25–49, 50–99, 100 or more); a member
 * lookup by name, whose match shows the member's party and documents and
 * links to their profile; and serving members by years in the Riksdag, in
 * bands of four years. Each is empty without data. Fixture rows use the
 * prepared file's columns; names and counts are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it } from 'vitest';

import type { DashboardView, LoadResult, LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { politicianDocumentsView } from '../../src/browser/dashboard-views/existing/politician-documents.js';
import { politicianExperienceView } from '../../src/browser/dashboard-views/existing/politician-experience.js';
import { politicianLookupView, renderPoliticianLookup } from '../../src/browser/dashboard-views/existing/politician-lookup.js';
import { POLITICIAN_SOURCES } from '../../src/browser/dashboard-views/summaries/politician.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const HEADER = 'person_id,name,party,days,documents_last_year,documents_total,last_document,votes_last_year,absence_rate,rebel_rate,in_risk_summary,profile';

/** Documents 0, 9, 10, 24, 25, 99, 100 and 205 (each band's edges); days 0 to 7227. */
const TABLES: LoadedTables = {
  members: rows(HEADER, [
    '0100000000008,Hanna Åtta,S,7227,205,1881,,971,3.6,0,yes,yes',
    '0100000000001,Anna Ett,M,0,0,0,,,,,no,yes',
    '0100000000002,Bo Två,-,1460,9,30,,971,5,0,yes,yes',
    '0100000000003,Cecilia Tre,SD,1461,10,40,,971,5,0,yes,yes',
    '0100000000004,Dan Fyra,MP,2921,24,50,,971,5,0,yes,yes',
    '0100000000005,Eva Fem,C,2922,25,60,,971,5,0,yes,yes',
    '0100000000006,Filip Sex,V,4382,99,70,,971,5,0,yes,yes',
    '0100000000007,Greta Sju,KD,5844,100,80,,971,5,0,yes,yes',
  ]),
};

function built<D>(view: DashboardView<D>, tables: LoadedTables = TABLES): ViewResult {
  const data = view.prepare!(tables);
  const period = view.periods(data, CONTEXT)[0];
  if (!period) throw new Error(`${view.id}: no period`);
  const result = view.build(data, period.id, CONTEXT);
  if (result.empty) throw new Error(`${view.id}: no data`);
  return result;
}

function isEmpty<D>(view: DashboardView<D>): boolean {
  const data = view.prepare!({ members: [] });
  return view.periods(data, CONTEXT).length === 0 && view.build(data, 'all', CONTEXT).empty === true;
}

/** The lookup's section as the page has it: the board's question and line, then the loading line. */
async function renderLookup(load: () => Promise<LoadResult> = async () => ({ ok: true, tables: TABLES })): Promise<HTMLElement> {
  const section = document.createElement('section');
  section.setAttribute('data-rm-dashboard-view', 'politician-lookup');
  section.innerHTML = '<h2 data-rm-part="heading">Look up a member</h2>'
    + '<p class="rm-dashboard-lead" data-rm-part="lead">Find any serving member by name.</p>'
    + '<p class="rm-dashboard-status">Loading the data…</p>';
  document.body.append(section);
  await renderPoliticianLookup(section, { text: CONTEXT.text, lang: 'en', load, loadDates: async () => null });
  return section;
}

/** Type `name` into the lookup and send it, as a reader would; returns the result line. */
function ask(section: HTMLElement, name: string): HTMLElement {
  const input = section.querySelector<HTMLInputElement>('[data-testid="politician-lookup-input"]')!;
  input.value = name;
  section.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return section.querySelector<HTMLElement>('[data-testid="politician-lookup-result"]')!;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('"How many documents do most members write?" (politician-documents)', () => {
  it('counts the serving members in each band of documents written last year, bands in order', () => {
    const { chart } = built(politicianDocumentsView);
    expect(chart.labels).toEqual(['0', '1–9', '10–24', '25–49', '50–99', '100 or more']);
    expect(chart.series).toEqual([{ label: 'Members', data: [1, 1, 2, 1, 1, 2] }]);
    expect(chart).toMatchObject({ type: 'bar', unit: 'count', labelHeading: 'Documents last year' });
  });

  it('has the board\'s question as its title, names its export and column, and a values table', () => {
    const result = built(politicianDocumentsView);
    expect(result.finding).toBe('How many documents do most members write?');
    expect(result.explainer).toContain('documents_last_year');
    expect(result.explainer).toContain('8 serving members');
    expect(result.table?.columns).toEqual(['Documents last year', 'Members']);
    expect(result.table?.rows).toEqual([['0', 1], ['1–9', 1], ['10–24', 2], ['25–49', 1], ['50–99', 1], ['100 or more', 2]]);
    expect(Object.values(politicianDocumentsView.sources).map((s) => s.path)).toEqual([POLITICIAN_SOURCES.members.path]);
  });

  it('is empty without data', () => {
    expect(isEmpty(politicianDocumentsView)).toBe(true);
  });
});

describe('"Look up a member" (politician-lookup)', () => {
  it('suggests every serving member by name and party, in name order', () => {
    const lookup = politicianLookupView.build(politicianLookupView.prepare(TABLES), CONTEXT);
    if (lookup.empty) throw new Error('no data');
    expect(lookup.suggestions).toEqual([
      'Anna Ett (M)', 'Bo Två (No party)', 'Cecilia Tre (SD)', 'Dan Fyra (MP)', 'Eva Fem (C)', 'Filip Sex (V)', 'Greta Sju (KD)', 'Hanna Åtta (S)',
    ]);
  });

  it('shows a match\'s party and documents last year, with the name linked to the profile; an unknown name is told to pick from the list', async () => {
    const section = await renderLookup();
    expect(section.querySelector('h2')?.textContent).toBe('Look up a member');
    const result = ask(section, 'Hanna Åtta (S)');
    expect(result.textContent).toBe('Hanna Åtta (S) wrote 205 documents last year. Open the profile for the full record.');
    const link = result.querySelector('a');
    expect(link?.textContent).toBe('Hanna Åtta');
    expect(link?.getAttribute('href')).toBe('profiles/members/0100000000008.html');
    expect(link?.getAttribute('data-testid')).toBe('politician-lookup-profile-link');
    expect(ask(section, '  bo två ').textContent).toBe('Bo Två (No party) wrote 9 documents last year. Open the profile for the full record.');
    const unknown = ask(section, 'Nobody');
    expect(unknown.textContent).toBe('No serving member by that name. Pick a name from the list.');
    expect(unknown.querySelector('a')).toBeNull();
  });

  it('has the failed state with Try again, and the no-data line when the file has no rows', async () => {
    const failed = await renderLookup(async () => ({ ok: false, reason: 'HTTP 500', file: POLITICIAN_SOURCES.members.path }));
    expect(failed.querySelector('[data-rm-part="status"]')?.textContent).toBe('The data could not be loaded. Try again.');
    expect(failed.querySelector('[data-testid="dashboard-retry"]')).not.toBeNull();
    document.body.replaceChildren();
    const empty = await renderLookup(async () => ({ ok: true, tables: { members: [] } }));
    expect(empty.querySelector('[data-rm-part="status"]')?.textContent).toBe('There is no data for this period.');
    expect(empty.querySelector('form')).toBeNull();
  });
});

describe('"How experienced is the chamber?" (politician-experience)', () => {
  it('counts the serving members by whole years in the Riksdag, in bands of four years', () => {
    const { chart } = built(politicianExperienceView);
    expect(chart.labels).toEqual(['0–3 years', '4–7 years', '8–11 years', '12–15 years', '16 years or more']);
    expect(chart.series).toEqual([{ label: 'Members', data: [2, 2, 2, 0, 2] }]);
    expect(chart).toMatchObject({ type: 'bar', unit: 'count', labelHeading: 'Years in the Riksdag' });
  });

  it('has the board\'s question as its title, names its export and column, and a values table', () => {
    const result = built(politicianExperienceView);
    expect(result.finding).toBe('How experienced is the chamber?');
    expect(result.explainer).toContain('total_days_served_parliament');
    expect(result.table?.columns).toEqual(['Years in the Riksdag', 'Members']);
    expect(result.table?.rows[4]).toEqual(['16 years or more', 2]);
  });

  it('is empty without data', () => {
    expect(isEmpty(politicianExperienceView)).toBe(true);
  });
});
