/**
 * @file tests/dashboard-views/parties.test.ts
 * @description The Parties main view (US-0106 U8, US7.1, AC7.1.1, AC7.1.4),
 * built as its refined board draws it: for the picked year, one bar per
 * party with the share of votes it was on the winning side of and a thin bar
 * for the same year of the last term, the "In short" summary, four key
 * figures, and a drill-down to the members who voted against the party
 * line, names as plain text. Fixture tables are the prepared files' rows:
 * the party years use the real figures for 2021 and 2023–2025 and made-up
 * ones for 2020 and 2022; the members are made up.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it, vi } from 'vitest';

import type { LoadResult, LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { POLITICIAN_DASHBOARD, createPartiesView, partiesView } from '../../src/browser/dashboard-views/existing/parties.js';
import { SUMMARY_SOURCES } from '../../src/browser/dashboard-views/summaries.js';
import { PARTIES_SOURCES } from '../../src/browser/dashboard-views/summaries/parties.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { echoText, englishText } from '../dashboard-framework/helpers.js';

const ENGLISH: ViewContext = { text: englishText(), lang: 'en' };
const ECHO: ViewContext = { text: echoText, lang: 'en' };

/** CSV rows the way the loader gives them: every cell a string. */
function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const PERFORMANCE_HEADER = 'year,party,votes_held,votes_won,winning_share,participation,member_votes,members,in_government';
const PERFORMANCE = [
  // Made up: SD has no row in 2020, as before 2010.
  '2020,C,400,300,75,80,1000,31,no', '2020,KD,400,150,37.5,80,1000,22,no', '2020,L,400,250,62.5,80,1000,19,no',
  '2020,M,400,180,45,80,1000,70,no', '2020,MP,400,360,90,80,1000,16,yes', '2020,S,400,362,90.5,80,1000,100,yes',
  '2020,V,400,260,65,80,1000,27,no',
  '2021,C,557,407,73.07,23.86,17267,31,no', '2021,KD,557,286,51.3465,21.67,12254,22,no', '2021,L,557,380,68.2226,23.54,10641,19,no',
  '2021,M,557,310,55.6553,23.17,38990,70,no', '2021,MP,557,503,90.3052,25.52,8912,16,yes', '2021,S,557,504,90.4847,23.54,55700,100,yes',
  '2021,SD,557,264,47.3968,23.75,34534,62,no', '2021,V,557,369,66.2478,22.38,15039,27,no',
  '2022,M,684,408,59.6491,84.04,47818,70,yes', '2022,S,684,612,89.4737,85.62,68617,100,yes',
  '2023,C,390,178,45.641,85.69,9360,24,no', '2023,M,390,388,99.4872,86.71,26520,68,yes', '2023,S,390,236,60.5128,86.74,41730,107,no',
  '2024,C,423,242,57.2104,84.44,10152,24,no', '2024,KD,423,420,99.2908,81.87,8037,19,yes', '2024,L,423,421,99.5272,79.6,6768,16,yes',
  '2024,M,423,421,99.5272,86.51,28764,68,yes', '2024,MP,423,161,38.0615,81.06,7614,18,no', '2024,S,423,214,50.591,86.5,44859,106,no',
  '2024,SD,423,325,76.8322,86.39,30456,72,no', '2024,V,423,201,47.5177,82.32,10152,24,no',
  '2025,C,452,236,52.2124,84.06,10848,24,no', '2025,KD,452,447,98.8938,82.86,8588,19,yes', '2025,L,452,448,99.115,81.01,7232,16,yes',
  '2025,M,452,448,99.115,86.67,30736,68,yes', '2025,MP,452,162,35.8407,82.04,8136,18,no', '2025,S,452,237,52.4336,86.68,47912,106,no',
  '2025,SD,452,335,74.115,86.32,32544,72,no', '2025,V,452,202,44.6903,82.42,10751,24,no',
];

const ATTENDANCE = [
  '2024,M,28764,3884,86.4970', '2024,S,44859,6056,86.4999',
  '2025,C,10848,1729,84.0616', '2025,KD,8588,1472,82.8598', '2025,L,7232,1373,81.0149', '2025,M,30736,4097,86.6704',
  '2025,MP,8136,1461,82.0428', '2025,S,47912,6384,86.6756', '2025,SD,32544,4452,86.3201', '2025,V,10751,1890,82.4202',
];

const REBELS = rows('party,kind,person_id,name,votes_against,has_profile', [
  'M,count,,,195,',
  'M,member,0100000000001,Anna Ek,57,no',
  'M,member,0100000000002,Bo Lind,47,yes',
  'M,member,0100000000003,Carl Berg,42,no',
  'MP,count,,,1,',
  'MP,member,0100000000004,Dora Sand,1,yes',
]);

function tables(): LoadedTables {
  return {
    performance: rows(PERFORMANCE_HEADER, PERFORMANCE),
    attendance: rows('year,party,votes,absent,present_share', ATTENDANCE),
  };
}

const loaded = (): Promise<LoadResult> => Promise.resolve({ ok: true, tables: { rebels: REBELS } });
const view = createPartiesView(loaded);
const data = view.prepare!(tables());

function build(period: string, context: ViewContext = ENGLISH, on = view, from = data): ViewResult {
  const result = on.build(from, period, context);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

const LABELS_2025 = [
  'Moderates (M)', 'Liberals (L)', 'Christian Democrats (KD)', 'Sweden Democrats (SD)',
  'Social Democrats (S)', 'Centre Party (C)', 'Left Party (V)', 'Green Party (MP)',
];

describe('partiesView — the Parties dashboard', () => {
  it('offers the three newest full years under "Year", newest first, and shows the newest', () => {
    const options = view.periods(data, ENGLISH);
    expect(options).toEqual([{ id: '2025', label: '2025' }, { id: '2024', label: '2024' }, { id: '2023', label: '2023' }]);
    expect(view.defaultPeriod?.(options)).toBe('2025');
    expect(view.periodLabel).toBe('dashboardFramework.labels.year');
    expect(view.slug).toBe('parties');
  });

  it('draws one bar per party, highest share first and equal shares with the larger party (by seats) first, with full names and whole percents', () => {
    const result = build('2025');
    expect(result.chart.labels).toEqual(LABELS_2025);
    expect(result.chart.series).toEqual([{ label: '2025', data: [99, 99, 99, 74, 52, 52, 45, 36] }]);
    expect(result.chart).toMatchObject({ type: 'bar', horizontal: true, unit: 'percent', labelHeading: 'Party' });
  });

  it('compares each party with the same year of the last term, four years earlier, as a gap without a row', () => {
    expect(build('2025').comparison).toEqual({ label: '2021 (last term)', data: [56, 68, 51, 47, 90, 73, 66, 90] });
    const earlier = build('2024');
    expect(earlier.chart.labels[3]).toBe('Sweden Democrats (SD)');
    expect(earlier.comparison?.label).toBe('2020 (last term)');
    expect(earlier.comparison?.data[3]).toBeNull();
  });

  it('writes the "In short" summary and the finding from the numbers, with the government parties of the comparison year', () => {
    const result = build('2025');
    expect(result.summary).toBe([
      'The Moderates, Christian Democrats and Liberals were on the winning side of 99% of votes in 2025, and the Sweden Democrats of three in four.',
      'The Green Party and Social Democrats, in government in 2021 and winning nine in ten votes then, are in opposition now and win about half or fewer.',
      'Pick a party to see which of its members have broken ranks.',
    ].join(' '));
    expect(result.finding).toBe('The government side wins nearly every vote; the Green Party and Social Democrats have lost the most ground');
  });

  it('gives the 4 key figures of the board, naming the largest party by seats when parties tie at the top share', () => {
    const result = build('2025');
    expect(result.figures.map((f) => [f.key, f.value, f.unit])).toEqual([
      ['topShare', 99, 'percent'],
      ['votesHeld', 452, 'count'],
      ['largestFall', -54, 'score'],
      ['presence', 85, 'percent'],
    ]);
    expect(result.figures.map((f) => f.label)).toEqual([
      'Votes in 2025 the Moderates ended on the winning side of',
      'Votes held in the chamber in 2025',
      'Fall in the Green Party’s winning share since 2021, in percentage points',
      'Share of the chamber’s votes members were present for in 2025',
    ]);
    expect(result.figures[0]?.previous).toBe(100);
  });

  it('shows "n/a" with a reason, never 0, when there is nothing to compare or no presence data (FR2.4)', () => {
    const figures = build('2023', ECHO).figures;
    const fall = figures.find((f) => f.key === 'largestFall')!;
    expect(fall.value).toBeNull();
    expect(fall.reason).toBe('dashboardViews.parties.na.noCompare');
    const presence = figures.find((f) => f.key === 'presence')!;
    expect(presence.value).toBeNull();
    expect(presence.reason).toBe('dashboardViews.parties.na.noPresence');
    expect(build('2023').comparison?.data.every((v) => v === null)).toBe(true);
  });

  it('opens a party\'s members who voted against the party line: the count, the top 3, profile links and the Politician link (AC7.1.4, AC11.2.5)', async () => {
    const drill = build('2025').drill!;
    expect(drill.title).toBe('members who voted against the party line');
    expect(drill.what).toBe('the members');
    expect(drill.link).toEqual({ text: 'Open these members in the Politician dashboard', href: POLITICIAN_DASHBOARD });
    expect(POLITICIAN_DASHBOARD).toBe('/politician-dashboard.html');
    const items = await drill.load({ index: 0, label: 'Moderates (M)' });
    expect(items.more).toBe('195 members, current and former, have voted against the party line at least once. '
      + 'All-time totals from the voting anomaly export, which gives no date.');
    expect(items.items).toEqual([
      { name: 'Anna Ek (M)', detail: '57 votes against the party · former member, no profile' },
      { name: 'Bo Lind (M)', detail: '47 votes against the party', href: '../profiles/members/0100000000002.html' },
      { name: 'Carl Berg (M)', detail: '42 votes against the party · former member, no profile' },
    ]);
    const one = await drill.load({ index: 7, label: 'Green Party (MP)' });
    expect(one.more).toMatch(/^1 member, current or former, has voted against the party line at least once\./);
    expect(one.items).toEqual([{ name: 'Dora Sand (MP)', detail: '1 vote against the party', href: '../profiles/members/0100000000004.html' }]);
  });

  it('keeps a former member without a profile as plain text, with the note, never a broken link (AC11.2.5)', async () => {
    const items = await build('2025').drill!.load({ index: 0, label: 'Moderates (M)' });
    const former = items.items.filter((item) => item.detail.includes('former member, no profile'));
    expect(former.map((item) => item.name)).toEqual(['Anna Ek (M)', 'Carl Berg (M)']);
    for (const item of former) expect(item).not.toHaveProperty('href');
  });

  it('loads the members file only when a bar is picked, once for every bar, and gives a party without members the empty state', async () => {
    const load = vi.fn(loaded);
    const lazy = createPartiesView(load);
    const drill = build('2025', ECHO, lazy, lazy.prepare!(tables())).drill!;
    expect(load).not.toHaveBeenCalled();
    await drill.load({ index: 0, label: 'M' });
    const empty = await drill.load({ index: 1, label: 'L' });
    expect(load).toHaveBeenCalledTimes(1);
    expect(empty).toEqual({ items: [], why: 'dashboardViews.parties.drill.none' });
  });

  it('gives the drill-down its failed state when the members file does not load, and loads it again on Try again', async () => {
    const load = vi.fn((): Promise<LoadResult> => Promise.resolve({ ok: false, reason: 'Could not load', file: PARTIES_SOURCES.rebels.path }));
    const failing = createPartiesView(load);
    const drill = build('2025', ECHO, failing, failing.prepare!(tables())).drill!;
    await expect(drill.load({ index: 1, label: 'M' })).rejects.toThrow(PARTIES_SOURCES.rebels.path);
    await expect(drill.load({ index: 1, label: 'M' })).rejects.toThrow();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('keeps one decimal in the table, with the change in points, votes won and votes held', () => {
    const table = build('2025').table!;
    expect(table.caption).toBe('Share of votes each party was on the winning side of in 2025 and 2021');
    expect(table.columns).toEqual(['Party', '2025', '2021', 'Change (points)', 'Votes won in 2025', 'Votes held']);
    expect(table.rows[0]).toEqual(['Moderates (M)', 99.1, 55.7, 43.5, 448, 452]);
    expect(table.rows.at(-1)).toEqual(['Green Party (MP)', 35.8, 90.3, -54.5, 162, 452]);
    expect(table.columnUnits).toEqual([null, 'percent', 'percent', 'score', 'count', 'count']);
    expect(build('2024').table?.rows[3]).toEqual(['Sweden Democrats (SD)', 76.8, 'n/a', 'n/a', 325, 423]);
  });

  it('reads only the prepared files, downloads the performance file, and names each export and column it uses', () => {
    expect(Object.values(view.sources).map((s) => s.path)).toEqual([PARTIES_SOURCES.performance.path, SUMMARY_SOURCES.attendance.path]);
    expect(Object.values(view.sources).every((s) => s.path.startsWith('/cia-data/summaries/'))).toBe(true);
    const explainer = build('2025').explainer;
    expect(explainer).toMatch(/^Share of votes each party was on the winning side of\. Thick bar 2025, thin bar 2021, the same year of the last term\./);
    for (const column of ['ballots_won', 'total_ballots', 'vote_count', 'absent']) expect(explainer).toContain(column);
  });

  it('gives the empty result, never invented values, when the files have no rows or a year has no data', () => {
    const none = view.prepare!({ performance: [], attendance: [] });
    expect(view.periods(none, ENGLISH)).toEqual([]);
    expect(view.build(none, '2025', ENGLISH)).toEqual({ empty: true });
    expect(view.build(view.prepare!({}), '2025', ENGLISH)).toEqual({ empty: true });
    expect(view.build(data, '1999', ENGLISH)).toEqual({ empty: true });
    expect(partiesView.id).toBe('parties');
  });

  it('changes every part with another year', () => {
    const later = build('2025');
    const earlier = build('2024');
    expect(earlier.chart.series[0]?.label).toBe('2024');
    expect(earlier.summary).toBe([
      'The Moderates and Liberals were on the winning side of 100% of votes in 2024, and the Christian Democrats of 99%.',
      'The Green Party and Social Democrats, in government in 2020 and winning nine in ten votes then, are in opposition now and win about half or fewer.',
      'Pick a party to see which of its members have broken ranks.',
    ].join(' '));
    expect(earlier.figures.map((f) => f.label)).not.toEqual(later.figures.map((f) => f.label));
    expect(earlier.figures.find((f) => f.key === 'votesHeld')?.value).toBe(423);
    expect(earlier.table?.caption).toContain('2024 and 2020');
    expect(earlier.explainer).toContain('Thick bar 2024, thin bar 2020');
  });

  it('words the finding and the summary for a year where the government side does not win nearly every vote and no party left government', () => {
    const mixed = view.prepare!({
      performance: rows(PERFORMANCE_HEADER, [
        '2021,M,100,50,50,80,100,70,yes', '2021,S,100,90,90,80,100,100,no',
        '2025,M,100,80,80,80,100,70,yes', '2025,S,100,60,60,80,100,100,no',
      ]),
      attendance: [],
    });
    const result = build('2025', ECHO, view, mixed);
    // The echo translator has no party names, so parties are named by their codes.
    expect(result.finding).toBe('dashboardViews.parties.finding.top party=M parties=S');
    expect(result.summary).toContain('dashboardViews.parties.summary.fall party=S compareYear=2021');
  });
});
