/**
 * @file tests/dashboard-views/politician.test.ts
 * @description The Politician main view (US-0106 U12, US11.1, AC11.1.1–
 * AC11.1.3), built as its refined board draws it: a "Measure" switch
 * (Documents, Votes cast, Absence) with no comparison bar, the ten serving
 * members highest on the picked measure, the "In short" summary, the finding
 * and four key figures built from the numbers, and a drill-down to the
 * member's last year in figures with a link to their profile. Fixture rows use
 * the prepared file's columns; the first members' figures are the real ones,
 * the rest are made up so the cut at ten, the ties and the members missing
 * from the risk summary can be checked.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import { createDrillPanel } from '../../src/browser/dashboard-framework/drill.js';
import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import type { DrillItems, LoadResult, LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { politicianView } from '../../src/browser/dashboard-views/existing/politician.js';
import { POLITICIAN_SOURCES } from '../../src/browser/dashboard-views/summaries/politician.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { echoText, englishText } from '../dashboard-framework/helpers.js';

const ENGLISH: ViewContext = { text: englishText(), lang: 'en' };
const ECHO: ViewContext = { text: echoText, lang: 'en' };

/** CSV rows the way the loader gives them: every cell a string. */
function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const HEADER = 'person_id,name,party,days,documents_last_year,documents_total,last_document,votes_last_year,absence_rate,rebel_rate,in_risk_summary,profile';

/**
 * Twelve serving members, out of order on purpose. Nils and Ulrika have the
 * same documents count; Dan is not in the member risk summary; Marléne sits
 * for no party.
 */
const MEMBERS = rows(HEADER, [
  '0100000000012,Camilla Hansén,MP,1200,5,309,,971,6,0,yes,yes',
  '0100000000001,Sten Bergheden,M,7227,205,1881,2025-10-07,971,3.6,0,yes,yes',
  '0100000000002,Ann-Sofie Lifvenhage,M,2000,192,774,2026-06-30,971,13.4,0,yes,yes',
  '0100000000003,Marléne Lund Kopparklint,-,3000,184,564,2026-07-03,971,24.1,0,yes,yes',
  '0100000000004,Annika Hirvonen,MP,3600,150,561,2026-06-01,971,7.3,0,yes,yes',
  '0100000000005,Markus Wiechel,SD,5000,139,1620,2026-05-01,971,10,1.5,yes,yes',
  '0100000000007,Ulrika Westerlund,MP,1500,40,387,,960,8,0,yes,yes',
  '0100000000006,Nils Seye Larsen,MP,500,40,155,,950,5,0,yes,yes',
  '0100000000008,Bo Ek,S,800,39,200,,971,50.98,2,yes,yes',
  '0100000000009,Dan Utan,C,400,30,90,,,,,no,yes',
  '0100000000010,Janine Alm Ericson,MP,2500,22,385,,24,2,0,yes,yes',
  '0100000000011,Jan Riise,MP,1000,10,274,,971,4,0,yes,yes',
]);

const TABLES: LoadedTables = { members: MEMBERS };
const data = politicianView.prepare!(TABLES);
const DATES = parseDataDates({ files: { 'politician-members.csv': { asOf: '2026-08-29', source: 'risk/view_politician_risk_summary_sample.csv', rule: 'newest-record' } } });

function build(measure = 'documents', context: ViewContext = ENGLISH): ViewResult {
  const result = politicianView.build(data, measure, context);
  if (result.empty) throw new Error(`no data for ${measure}`);
  return result;
}

function render(load: () => Promise<LoadResult>): Promise<HTMLElement> {
  vi.stubGlobal('Chart', undefined);
  const container = document.createElement('section');
  container.innerHTML = '<h2 data-rm-part="heading">The most active members</h2>';
  document.body.append(container);
  return renderDashboard(politicianView, container, {
    text: ENGLISH.text,
    lang: 'en',
    load,
    loadDates: async () => DATES,
    location: { href: 'https://riksdagsmonitor.com/politician-dashboard.html', search: '' },
    history: { replaceState: vi.fn() },
  }).then(() => container);
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('politicianView — the Politician dashboard', () => {
  it('offers Documents, Votes cast and Absence under "Measure", Documents first, and has no comparison bar', () => {
    const options = politicianView.periods(data, ENGLISH);
    expect(options).toEqual([
      { id: 'documents', label: 'Documents' }, { id: 'votes', label: 'Votes cast' }, { id: 'absence', label: 'Absence' },
    ]);
    expect(politicianView.defaultPeriod?.(options)).toBe('documents');
    expect(ENGLISH.text(politicianView.periodLabel!)).toBe('Measure');
    for (const measure of ['documents', 'votes', 'absence']) expect(build(measure).comparison).toBeUndefined();
  });

  it('draws the ten members highest on documents, most first, ties in name order, "(independent)" for no party, the value beside each bar', () => {
    const { chart } = build();
    expect(chart.labels).toEqual([
      'Sten Bergheden (M)', 'Ann-Sofie Lifvenhage (M)', 'Marléne Lund Kopparklint (independent)', 'Annika Hirvonen (MP)',
      'Markus Wiechel (SD)', 'Nils Seye Larsen (MP)', 'Ulrika Westerlund (MP)', 'Bo Ek (S)', 'Dan Utan (C)', 'Janine Alm Ericson (MP)',
    ]);
    expect(chart.series).toEqual([{ label: 'Documents', data: [205, 192, 184, 150, 139, 40, 40, 39, 30, 22] }]);
    expect(chart).toMatchObject({ type: 'bar', horizontal: true, valuesBesideBars: true, unit: 'count', labelHeading: 'Member' });
  });

  it('draws the ten highest on votes cast and on absence, leaving out a member with no vote figures', () => {
    const votes = build('votes').chart;
    expect(votes.labels).toEqual([
      'Ann-Sofie Lifvenhage (M)', 'Annika Hirvonen (MP)', 'Bo Ek (S)', 'Camilla Hansén (MP)', 'Jan Riise (MP)',
      'Markus Wiechel (SD)', 'Marléne Lund Kopparklint (independent)', 'Sten Bergheden (M)', 'Ulrika Westerlund (MP)', 'Nils Seye Larsen (MP)',
    ]);
    expect(votes.series[0]).toEqual({ label: 'Votes cast', data: [971, 971, 971, 971, 971, 971, 971, 971, 960, 950] });
    const absence = build('absence').chart;
    expect(absence.series[0]?.data).toEqual([50.98, 24.1, 13.4, 10, 8, 7.3, 6, 5, 4, 3.6]);
    expect(absence.unit).toBe('percent');
    expect(absence.labels).not.toContain('Dan Utan (C)');
  });

  it('writes the "In short" summary and the finding from the numbers', () => {
    expect(build().summary).toBe([
      'A few members write most of the Riksdag’s documents. In the last year, 3 of 12 members wrote half of them, and the typical member wrote 40.',
      'Of the ten most active writers, 4 are Green Party members.',
      'Pick a member to see their year in figures and open their profile.',
    ].join(' '));
    expect(build('absence').summary, 'the summary stays on documents whichever measure is picked').toBe(build().summary);
    expect(build().finding).toBe('Ten members wrote 99% of the Riksdag’s documents last year');
    expect(build('votes').finding).toBe('8 members cast 971 votes in the last year, the most of any member');
    expect(build('absence').finding).toBe('Bo Ek missed the most votes in the last year: 51%');
  });

  it('gives the 4 key figures of the board: the median, the members who wrote half, those with 100 or more and the members serving now', () => {
    const { figures } = build();
    expect(figures.map((f) => [f.key, f.value, f.unit, f.previous])).toEqual([
      ['median', 40, 'count', null], ['half', 3, 'count', null], ['hundred', 5, 'count', null], ['serving', 12, 'count', null],
    ]);
    expect(figures.map((f) => f.label)).toEqual([
      'Documents the typical member wrote last year', 'Members who wrote half of all documents',
      'Members who wrote 100 or more', 'Members serving now',
    ]);
    expect(build('votes').figures, 'the figures stay on documents whichever measure is picked').toEqual(figures);
  });

  it('opens a member\'s last year in figures and links to their profile (AC11.1.3)', async () => {
    const drill = build().drill!;
    expect(drill.title).toBe('the last year in figures');
    expect(drill.what).toBe('the member’s year');
    const items = await drill.load({ index: 0, label: 'Sten Bergheden (M)' });
    expect(items.more).toBe('The full record is on the profile.');
    expect(items.items).toEqual([
      { name: 'Documents last year', detail: '205' },
      { name: 'Documents in all', detail: '1,881' },
      { name: 'Absent from votes in the last year', detail: '3.6%' },
      { name: 'Votes in the last year', detail: '971' },
      { name: 'Open this member’s profile', detail: '', href: 'profiles/members/0100000000001.html' },
    ]);
  });

  it('shows "n/a" with the reason for a member who is not in the member risk summary', async () => {
    const items = await build().drill!.load({ index: 8, label: 'Dan Utan (C)' });
    expect(items.items.slice(2)).toEqual([
      { name: 'Absent from votes in the last year', detail: 'n/a: not in the member risk summary' },
      { name: 'Votes in the last year', detail: 'n/a: not in the member risk summary' },
      { name: 'Open this member’s profile', detail: '', href: 'profiles/members/0100000000009.html' },
    ]);
  });

  it('gives the drill-down panel its loading, failed and empty states', async () => {
    const spec = build('documents', ECHO).drill!;
    let fail = true;
    const panel = createDrillPanel({
      ...spec,
      load: (bar): Promise<DrillItems> => (fail ? Promise.reject(new Error('lost')) : spec.load(bar)),
    }, ECHO, 'politician-drill');
    document.body.append(panel.element);
    const button = document.createElement('button');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    panel.toggle(button, { index: 0, label: 'Sten Bergheden (M)' });
    expect(panel.element.querySelector('.rm-drill-status')?.textContent)
      .toBe('dashboardFramework.drill.loading what=dashboardViews.politician.drill.what');
    await Promise.resolve();
    await Promise.resolve();
    expect(panel.element.querySelector('[role="alert"]')).not.toBeNull();
    fail = false;
    panel.element.querySelector<HTMLButtonElement>('[data-testid="dashboard-drill-retry"]')!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(panel.element.querySelectorAll('.rm-drill-item')).toHaveLength(5);
    expect(await spec.load({ index: 10, label: 'none' })).toEqual({ items: [], why: 'dashboardFramework.drill.emptyWhy' });
  });

  it('shows the data date line and the citation of the prepared file', async () => {
    const container = await render(async () => ({ ok: true, tables: TABLES }));
    expect(container.querySelector('[data-rm-part="data-date"]')?.textContent).toBe('Data as of August 29, 2026.');
    expect(container.querySelector('.rm-dashboard-citation-text')?.textContent).toContain('data as of August 29, 2026');
    expect(container.querySelector('.rm-dashboard-citation-text')?.textContent).toContain('riksdagsmonitor.com/politician-dashboard.html');
  });

  it('reads the prepared file only, and names the export and column of each figure per measure', () => {
    const paths = Object.values(politicianView.sources).map((s) => s.path);
    expect(paths).toEqual([POLITICIAN_SOURCES.members.path]);
    expect(paths[0]).toBe('/cia-data/summaries/politician-members.csv');
    expect(politicianView.slug).toBe('politician');
    const documents = build().explainer;
    expect(documents).toMatch(/^Documents \(motions, questions and other papers\) written in the last year, as counted in the member export, newest document July 3, 2026\./);
    for (const named of ['view_riksdagen_politician_sample', 'documents_last_year', 'total_documents', 'view_politician_risk_summary_sample',
      'annual_vote_count', 'annual_absence_rate']) expect(documents).toContain(named);
    expect(build('votes').explainer).toMatch(/^Votes cast in the chamber in the last year\./);
    expect(build('votes').explainer).toContain('1 serving member is not in the member risk summary');
    expect(build('absence').explainer).toMatch(/^Share of the chamber’s votes each member missed in the last year\./);
    const { table } = build();
    expect(table?.columns).toEqual(['Member', 'Party', 'Documents']);
    expect(table?.rows[2]).toEqual(['Marléne Lund Kopparklint', 'independent', 184]);
    expect(table?.rows).toHaveLength(10);
    expect(build('absence').table?.columnUnits).toEqual([null, null, 'percent']);
  });

  it('gives the framework\'s failed state, never invented values, when the file does not load', async () => {
    const container = await render(async () => ({ ok: false, reason: 'HTTP 500', file: POLITICIAN_SOURCES.members.path }));
    expect(container.querySelector('[data-rm-part="status"]')?.textContent).toBe('The data could not be loaded. Try again.');
    expect(container.querySelector('[data-testid="dashboard-retry"]')).not.toBeNull();
    expect(container.querySelector('[data-rm-part="figures"]')).toBeNull();
  });

  it('gives the empty result when the file has no rows, or a measure nobody has', () => {
    const none = politicianView.prepare!({ members: [] });
    expect(politicianView.periods(none, ENGLISH)).toEqual([]);
    expect(politicianView.build(none, 'documents', ENGLISH)).toEqual({ empty: true });
    expect(politicianView.build(data, 'speeches', ENGLISH)).toEqual({ empty: true });
    expect(politicianView.id).toBe('politician');
  });
});
