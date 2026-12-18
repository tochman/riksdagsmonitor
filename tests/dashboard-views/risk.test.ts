/**
 * @file tests/dashboard-views/risk.test.ts
 * @description The Risk main view (US-0106 U17, US16.1, AC16.1.1–AC16.1.3),
 * built as its refined board draws it and as settled at plan approval: the
 * summary first says a score is a prompt to look closer, not a judgement;
 * one bar per party with the average risk score of its members, serving
 * members and substitutes, highest first, members for no party as a ninth
 * bar "No party (<n> members)"; no comparison bar; the finding and four key
 * figures built from the numbers; and a drill-down per party naming its five
 * highest-scoring members, with what raised each score (from absence and
 * party discipline only), serving members linked to their profiles and
 * substitutes as plain text. The risk levels are the export's own, with the
 * ranges seen in the data under the chart. Fixture rows use the prepared
 * file's columns and made-up members; the Risk cases moved here from
 * `existing.test.ts`.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import { createDrillPanel } from '../../src/browser/dashboard-framework/drill.js';
import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import type { DrillItems, LoadResult, LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { riskView } from '../../src/browser/dashboard-views/existing/risk.js';
import { RISK_SOURCES } from '../../src/browser/dashboard-views/summaries/risk.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { echoText, englishText } from '../dashboard-framework/helpers.js';

const ENGLISH: ViewContext = { text: englishText(), lang: 'en' };
const ECHO: ViewContext = { text: echoText, lang: 'en' };

/** CSV rows the way the loader gives them: every cell a string. */
function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const HEADER = 'person_id,name,party,serving,score,level,absence,effectiveness,discipline,productivity,collaboration,total,profile';

/**
 * Fourteen members, out of order on purpose: three Left Party (one a
 * substitute), three Moderates (one a substitute), six Social Democrats (one
 * at high risk, two with equal scores, one substitute) and two members for no
 * party, one with an id of 12 digits.
 */
const MEMBERS = rows(HEADER, [
  '0100000000008,Sven Åtta,S,yes,30.00,MEDIUM,4,1,0,0,0,5,yes',
  '0100000000001,Vera Ett,V,yes,40.33,MEDIUM,5,1,1,1,0,9,yes',
  '0100000000002,Viktor Två,V,yes,39.98,MEDIUM,8,2,0,0,0,13,yes',
  '0100000000003,Vanja Tre,V,no,20.00,LOW,0,0,0,0,0,0,no',
  '0100000000004,Mats Fyra,M,yes,25.00,MEDIUM,0,1,2,0,0,3,yes',
  '0100000000005,Maria Fem,M,yes,15.00,LOW,0,0,0,0,0,0,yes',
  '0100000000006,Mona Sex,M,no,12.00,LOW,0,1,0,0,0,1,no',
  '0100000000007,Sara Sju,S,yes,47.31,HIGH,8,1,1,1,0,11,yes',
  '0100000000009,Stina Nio,S,yes,30.00,MEDIUM,3,1,0,0,0,7,yes',
  '0100000000010,Sam Tio,S,yes,22.00,LOW,1,2,0,0,0,3,yes',
  '0100000000011,Siv Elva,S,yes,20.00,LOW,2,1,0,0,0,3,yes',
  '0100000000012,Sune Tolv,S,no,10.00,LOW,0,0,0,0,0,0,no',
  '023001325318,Ia Utan,-,yes,35.00,MEDIUM,4,1,0,1,0,6,yes',
  '0100000000014,Ivo Utan,-,yes,29.00,MEDIUM,4,1,0,1,0,6,yes',
]);

const TABLES: LoadedTables = { members: MEMBERS };
const data = riskView.prepare!(TABLES);
const DATES = parseDataDates({ files: { 'risk-members.csv': { asOf: '2026-08-29', source: 'risk/view_politician_risk_summary_sample.csv', rule: 'newest-record' } } });

function build(context: ViewContext = ENGLISH, prepared = data): ViewResult {
  const result = riskView.build(prepared, 'all', context);
  if (result.empty) throw new Error('no data');
  return result;
}

function render(load: () => Promise<LoadResult>): Promise<HTMLElement> {
  vi.stubGlobal('Chart', undefined);
  const container = document.createElement('section');
  container.innerHTML = '<h2 data-rm-part="heading">Average risk score per party</h2>';
  document.body.append(container);
  return renderDashboard(riskView, container, {
    text: ENGLISH.text,
    lang: 'en',
    load,
    loadDates: async () => DATES,
    location: { href: 'https://riksdagsmonitor.com/dashboards/risk.html', search: '' },
    history: { replaceState: vi.fn() },
  }).then(() => container);
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('riskView — the Risk dashboard', () => {
  it('first says a score is a prompt to look closer, not a judgement (AC16.1.1, FR4.4)', () => {
    const { summary } = build();
    expect(summary).toMatch(/^A risk score is a prompt to look closer, not a judgement\. /);
    expect(summary).toBe([
      'A risk score is a prompt to look closer, not a judgement.',
      'It adds up warning signs in a member’s record, mostly absence.',
      'Of the parties, Left Party members score highest on average, 33.4; Moderates lowest, 17.3.',
      '1 of 14 members is at high risk.',
    ].join(' '));
  });

  it('draws each party’s average over serving members and substitutes, highest first, no party as its own bar, and no comparison bar', () => {
    const result = build();
    expect(result.chart.labels).toEqual(['Left Party (V)', 'No party (2 members)', 'Social Democrats (S)', 'Moderates (M)']);
    expect(result.chart.series).toEqual([{ label: 'Average risk score', data: [33.4, 32, 26.6, 17.3] }]);
    expect(result.chart).toMatchObject({ type: 'bar', horizontal: true, valuesBesideBars: true, unit: 'score', labelHeading: 'Party' });
    expect(result.comparison).toBeUndefined();
    expect(riskView.periods(data, ENGLISH).map((p) => p.id)).toEqual(['all']);
  });

  it('builds the finding and the four key figures from the numbers', () => {
    const result = build();
    expect(result.finding).toBe('Left Party members carry the highest scores, mostly from absence');
    expect(result.figures.map((f) => [f.key, f.value, f.unit, f.previous])).toEqual([
      ['high', 1, 'count', null], ['medium', 7, 'count', null], ['commonKind', 39, 'count', null], ['highestParty', 33.4, 'score', null],
    ]);
    expect(result.figures.map((f) => f.label)).toEqual([
      'Members at high risk, of 14 (serving and substitutes)',
      'Members at medium risk',
      'Absence warnings recorded for serving members (one member can have several), the most common sign',
      'Average score in the Left Party, the highest of the parties',
    ]);
  });

  it('words the high-risk sentence by its count: none, one or more', () => {
    const noneHigh = riskView.prepare!({ members: MEMBERS.filter((row) => row.level !== 'HIGH') });
    expect(build(ENGLISH, noneHigh).summary).toMatch(/ None of the 13 members is at high risk\.$/);
    const twoHigh = riskView.prepare!({ members: MEMBERS.map((row) => (row.person_id === '0100000000001' ? { ...row, level: 'HIGH' } : row)) });
    expect(build(ENGLISH, twoHigh).summary).toMatch(/ 2 of 14 members are at high risk\.$/);
  });

  it('gives each party’s average, its members and how many are low, medium and high in the values table', () => {
    const { table } = build();
    expect(table?.columns).toEqual(['Party', 'Average risk score', 'Members', 'Low', 'Medium', 'High']);
    expect(table?.rows).toEqual([
      ['Left Party (V)', 33.4, 3, 1, 2, 0],
      ['No party (2 members)', 32, 2, 0, 2, 0],
      ['Social Democrats (S)', 26.6, 6, 3, 2, 1],
      ['Moderates (M)', 17.3, 3, 2, 1, 0],
    ]);
    expect(table?.columnUnits).toEqual([null, 'score', 'count', 'count', 'count', 'count']);
  });

  it('lists a party’s five highest scores first, each with what raised it, under the line with its members and levels', async () => {
    const drill = build().drill!;
    expect(drill.title).toBe('members with the highest scores');
    expect(drill.what).toBe('the members');
    const items = await drill.load({ index: 2, label: 'Social Democrats (S)' });
    expect(items.more).toBe('6 members: 3 low, 2 medium, 1 high. Highest scores first; what raised each score:');
    expect(items.items.map((item) => [item.name, item.detail])).toEqual([
      ['Sara Sju (S)', 'score 47.3 · absence and party discipline'],
      ['Stina Nio (S)', 'score 30 · mostly absence'],
      ['Sven Åtta (S)', 'score 30 · mostly absence'],
      ['Sam Tio (S)', 'score 22 · absence'],
      ['Siv Elva (S)', 'score 20 · mostly absence'],
    ]);
    const moderates = await drill.load({ index: 3, label: 'Moderates (M)' });
    expect(moderates.items.map((item) => item.detail)).toEqual([
      'score 25 · party discipline', 'score 15 · no warnings', 'score 12 · other warnings',
    ]);
  });

  it('links a named serving member to their profile and leaves a substitute as plain text (AC16.1.2, FR6.5)', async () => {
    const drill = build().drill!;
    const left = await drill.load({ index: 0, label: 'Left Party (V)' });
    expect(left.items).toEqual([
      { name: 'Vera Ett (V)', detail: 'score 40.3 · absence and party discipline', href: '../profiles/members/0100000000001.html' },
      { name: 'Viktor Två (V)', detail: 'score 40 · mostly absence', href: '../profiles/members/0100000000002.html' },
      { name: 'Vanja Tre (V)', detail: 'score 20 · no warnings' },
    ]);
    const none = await drill.load({ index: 1, label: 'No party (2 members)' });
    expect(none.items.map((item) => [item.name, item.href])).toEqual([
      ['Ia Utan (independent)', '../profiles/members/023001325318.html'],
      ['Ivo Utan (independent)', '../profiles/members/0100000000014.html'],
    ]);
  });

  it('links "How the scores are built" to the page’s explainer section', () => {
    expect(build().drill!.link).toEqual({ text: 'How the scores are built, by kind of warning sign', href: '#risk-explainer' });
  });

  it('gives the drill-down panel its loading, failed and empty states', async () => {
    const spec = build(ECHO).drill!;
    let fail = true;
    const panel = createDrillPanel({
      ...spec,
      load: (bar): Promise<DrillItems> => (fail ? Promise.reject(new Error('lost')) : spec.load(bar)),
    }, ECHO, 'risk-drill');
    document.body.append(panel.element);
    const button = document.createElement('button');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    panel.toggle(button, { index: 2, label: 'S' });
    expect(panel.element.querySelector('.rm-drill-status')?.textContent)
      .toBe('dashboardFramework.drill.loading what=dashboardViews.risk.drill.what');
    await Promise.resolve();
    await Promise.resolve();
    expect(panel.element.querySelector('[role="alert"]')).not.toBeNull();
    fail = false;
    panel.element.querySelector<HTMLButtonElement>('[data-testid="dashboard-drill-retry"]')!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(panel.element.querySelectorAll('.rm-drill-item')).toHaveLength(5);
    expect(await spec.load({ index: 9, label: 'none' })).toEqual({ items: [], why: 'dashboardFramework.drill.emptyWhy' });
  });

  it('shows the data date line and the citation of the prepared file', async () => {
    const container = await render(async () => ({ ok: true, tables: TABLES }));
    expect(container.querySelector('[data-rm-part="data-date"]')?.textContent).toBe('Data as of August 29, 2026.');
    expect(container.querySelector('.rm-dashboard-citation-text')?.textContent).toContain('data as of August 29, 2026');
    expect(container.querySelector('.rm-dashboard-citation-text')?.textContent).toContain('riksdagsmonitor.com/dashboards/risk.html');
  });

  it('reads the prepared file only, says what the chart averages, gives the level ranges seen in the data and names the export and columns', () => {
    const paths = Object.values(riskView.sources).map((s) => s.path);
    expect(paths).toEqual([RISK_SOURCES.members.path]);
    expect(paths[0]).toBe('/cia-data/summaries/risk-members.csv');
    expect(riskView.slug).toBe('risk');
    const { explainer } = build();
    expect(explainer).toMatch(/^Average risk score per party, 0–100, over serving members and substitutes\. There is no score history to compare with last term\. /);
    expect(explainer).toContain('The levels are the export’s own; in this data, low runs from 10 to 22, medium from 25 to 40.3 and high from 47.3 to 47.3.');
    for (const named of ['view_politician_risk_summary_sample', 'risk_score', 'risk_level']) expect(explainer).toContain(named);
  });

  it('adds the minimal level, lowest first, to the table, the party line and the ranges when a member has it', () => {
    const minimal = riskView.prepare!({ members: MEMBERS.map((row) => (row.person_id === '0100000000012' ? { ...row, score: '5.00', level: 'MINIMAL' } : row)) });
    const result = build(ENGLISH, minimal);
    expect(result.table?.columns).toEqual(['Party', 'Average risk score', 'Members', 'Minimal', 'Low', 'Medium', 'High']);
    expect(result.table?.rows).toContainEqual(['Social Democrats (S)', 25.7, 6, 1, 2, 2, 1]);
    expect(result.table?.rows).toContainEqual(['Left Party (V)', 33.4, 3, 0, 1, 2, 0]);
    expect(result.table?.columnUnits).toEqual([null, 'score', 'count', 'count', 'count', 'count', 'count']);
    expect(result.explainer).toContain('in this data, minimal runs from 5 to 5, low runs from 12 to 22, medium from 25 to 40.3 and high from 47.3 to 47.3.');
  });

  it('names the minimal members in the party line only when the party data has the level', async () => {
    const minimal = riskView.prepare!({ members: MEMBERS.map((row) => (row.person_id === '0100000000012' ? { ...row, score: '5.00', level: 'MINIMAL' } : row)) });
    const items = await build(ENGLISH, minimal).drill!.load({ index: 2, label: 'Social Democrats (S)' });
    expect(items.more).toBe('6 members: 1 minimal, 2 low, 2 medium, 1 high. Highest scores first; what raised each score:');
  });

  it('gives the failed state, never invented values, when the file does not load, and the empty result without rows', async () => {
    const container = await render(async () => ({ ok: false, reason: 'HTTP 500', file: RISK_SOURCES.members.path }));
    expect(container.querySelector('[data-rm-part="status"]')?.textContent).toBe('The data could not be loaded. Try again.');
    expect(container.querySelector('[data-testid="dashboard-retry"]')).not.toBeNull();
    expect(container.querySelector('[data-rm-part="figures"]')).toBeNull();
    const none = riskView.prepare!({ members: [] });
    expect(riskView.periods(none, ENGLISH)).toEqual([]);
    expect(riskView.build(none, 'all', ENGLISH)).toEqual({ empty: true });
    expect(riskView.id).toBe('risk');
  });
});
