/**
 * @file tests/dashboard-views/coalitions.test.ts
 * @description The Coalitions main view (US-0106 U9, US8.1, AC8.1.1), built
 * as its refined board draws it: no period picker and no comparison bar (the
 * pairs export adds up all years), one bar per pair for the top 10 of the
 * real pairs, the "In short" summary and the finding built from the numbers,
 * four key figures, and a drill-down to the votes where a pair split in the
 * newest session with vote-by-vote records. The pairs are the real prepared
 * rows; the splits are made up, with the real counts.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { dataDateFor, parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import type { LoadResult, LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { coalitionsView, createCoalitionsView } from '../../src/browser/dashboard-views/existing/coalitions.js';
import { COALITIONS_SOURCES } from '../../src/browser/dashboard-views/summaries/coalitions.js';
import { RIKSDAGEN_URLS } from '../../src/browser/shared/analytics/search.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { echoText, englishText } from '../dashboard-framework/helpers.js';

const ENGLISH: ViewContext = { text: englishText(), lang: 'en' };
const ECHO: ViewContext = { text: echoText, lang: 'en' };

/** CSV rows the way the loader gives them: every cell a string. */
function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

const PAIRS_HEADER = 'party1,party2,shared_votes,agreed_votes,share';
/** The real `coalitions-pairs.csv`, out of order on purpose. */
const PAIRS = [
  'MP,S,10790,7598,70.4171', 'KD,M,10790,9115,84.4764', 'L,M,10790,9051,83.8832', 'KD,L,10790,9048,83.8554',
  'C,L,10790,8262,76.5709', 'C,KD,10790,8170,75.7183', 'C,M,10790,8024,74.3652', 'MP,V,10790,7420,68.7674',
  'S,V,10790,6943,64.3466', 'KD,SD,7522,4548,60.4626', 'M,SD,7522,4495,59.758', 'L,SD,7522,4447,59.1199',
  'L,S,10790,5693,52.7618', 'C,S,10790,5490,50.8804', 'M,S,10790,5457,50.5746', 'KD,S,10790,5414,50.1761',
  'C,SD,7522,3688,49.0295', 'C,MP,10790,5257,48.721', 'L,MP,10790,5192,48.1186', 'KD,MP,10790,4947,45.848',
  'M,MP,10790,4788,44.3744', 'S,SD,7522,3277,43.5655', 'MP,SD,7522,3043,40.4547', 'L,V,10790,4145,38.4152',
  'C,V,10790,4067,37.6923', 'KD,V,10790,3963,36.7285', 'M,V,10790,3851,35.6905', 'SD,V,7522,2615,34.7647',
];

const BLOCS = rows('session,bloc,parties,votes,agreed,share', [
  '2012/13,government,C KD L M,484,484,100', '2013/14,government,C KD L M,479,479,100', '2013/14,opposition,MP S SD V,462,23,4.9784',
]);

const SPLITS = rows('kind,party1,party2,session,votes,agreed,vote_id,vote_date,report,title,side1,side2', [
  'session,,,2013/14,481,,,2014-06-25,,,,',
  'pair,C,L,2013/14,479,479,,,,,,',
  'newest,C,L,2024/25,,,V-CL,2025-02-26,TU6,Transportpolitik,no,yes',
  'pair,KD,M,2013/14,479,479,,,,,,',
  'newest,KD,M,2020/21,,,V-KDM,2021-04-21,FiU49,Vårändringsbudget,no,yes',
  'pair,MP,S,2013/14,400,253,,,,,,',
  // Out of order on purpose; the view shows the 5 newest.
  'split,MP,S,2013/14,,,V-1,2014-03-12,MJU10,Miljöfrågor,yes,no',
  'split,MP,S,2013/14,,,V-2,2014-06-25,FiU25,Budget,yes,no',
  'split,MP,S,2013/14,,,V-3,2013-10-24,SoU2,Vård,no,yes',
  'split,MP,S,2013/14,,,V-4,2014-06-17,TU17,Luftfart,yes,no',
  'split,MP,S,2013/14,,,V-5,2014-04-10,FiU14,Krediter,yes,no',
  'split,MP,S,2013/14,,,V-6,2014-05-20,UbU8,Skola,yes,no',
  'newest,MP,S,2023/24,,,V-MPS,2024-05-16,UbU11,Skola,yes,no',
]);

const TABLES: LoadedTables = { pairs: rows(PAIRS_HEADER, PAIRS), blocs: BLOCS };
const loaded = (): Promise<LoadResult> => Promise.resolve({ ok: true, tables: { splits: SPLITS } });
const view = createCoalitionsView(loaded);
const data = view.prepare!(TABLES);
const PERIOD = view.periods(data, ENGLISH)[0]?.id ?? '';

function build(context: ViewContext = ENGLISH, on = view, from = data): ViewResult {
  const result = on.build(from, PERIOD, context);
  if (result.empty) throw new Error('no data');
  return result;
}

function render(load: () => Promise<LoadResult>): Promise<HTMLElement> {
  vi.stubGlobal('Chart', undefined);
  const container = document.createElement('section');
  container.innerHTML = '<h2 data-rm-part="heading">Coalitions</h2>';
  document.body.append(container);
  return renderDashboard(view, container, {
    text: ENGLISH.text,
    lang: 'en',
    load,
    loadDates: async () => parseDataDates({ files: { 'coalitions-pairs.csv': { asOf: '2026-06-30' } } }),
    location: { href: 'https://riksdagsmonitor.com/dashboards/coalitions.html', search: '' },
    history: { replaceState: vi.fn() },
  }).then(() => container);
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('coalitionsView — the Coalitions dashboard', () => {
  it('has no period picker and no comparison bar: the pairs export adds up all years', async () => {
    expect(view.periods(data, ENGLISH)).toHaveLength(1);
    expect(build().comparison).toBeUndefined();
    const container = await render(async () => ({ ok: true, tables: TABLES }));
    expect(container.querySelector('select')).toBeNull();
    expect(view.slug).toBe('coalitions');
  });

  it('draws the top 10 of the real pairs, highest share first, whole percents beside the bars, labelled "KD and M"', () => {
    const { chart } = build();
    expect(chart.labels).toEqual([
      'KD and M', 'L and M', 'KD and L', 'C and L', 'C and KD', 'C and M', 'MP and S', 'MP and V', 'S and V', 'KD and SD',
    ]);
    expect(chart.series).toEqual([{ label: 'Voted the same way', data: [84, 84, 84, 77, 76, 74, 70, 69, 64, 60] }]);
    expect(chart).toMatchObject({ type: 'bar', horizontal: true, valuesBesideBars: true, unit: 'percent', labelHeading: 'Pair of parties' });
  });

  it('orders equal shares by pair code and leaves out "no party" pairs', () => {
    const tied = view.prepare!({ pairs: rows(PAIRS_HEADER, ['L,M,100,80,80', '-,M,100,90,90', 'KD,M,100,80,80']), blocs: [] });
    expect(build(ENGLISH, view, tied).chart.labels).toEqual(['KD and M', 'L and M']);
  });

  it('writes the "In short" summary and the finding from the numbers', () => {
    const result = build();
    expect(result.summary).toBe([
      'Each pair among the Moderates, Christian Democrats and Liberals voted the same way in 84% of votes, the closest pairs in the chamber, counted over all years in the data.',
      'On the other side, the closest partner of the Social Democrats is the Green Party, ahead of the Left Party.',
      'Pick a pair to see where it split.',
    ].join(' '));
    expect(result.finding).toBe('Each pair among M, KD and L agrees in 84% of votes; no pair on the left comes close');
  });

  it('gives the 4 key figures of the board, with the SD pairs\' own vote count in the label', () => {
    const result = build();
    expect(result.figures.map((f) => [f.key, f.value, f.unit])).toEqual([
      ['closest', 84, 'percent'], ['left', 70, 'percent'], ['newcomer', 60, 'percent'], ['compared', 10790, 'count'],
    ]);
    expect(result.figures.map((f) => f.label)).toEqual([
      'Votes where the Moderates and Christian Democrats voted alike',
      'The closest pair on the left: Green Party and Social Democrats',
      'Christian Democrats and Sweden Democrats, the closest pair with SD',
      'Votes compared for each pair (7,522 for pairs with SD, which entered the Riksdag in 2010)',
    ]);
    expect(result.figures.every((f) => f.previous === null)).toBe(true);
  });

  it('names both periods side by side in the drill-down line, with the pair\'s own counts and its session\'s date', async () => {
    const drill = build().drill!;
    expect(drill.title).toBe('votes where the pair split, 2013/14');
    expect(drill.what).toBe('the votes');
    const items = await drill.load({ index: 6, label: 'MP and S' });
    expect(items.more).toBe('Over all years: of 10,790 shared votes they agreed in 7,598. '
      + 'The votes below are from session 2013/14, the newest with vote-by-vote records: 481 votes, the last on June 25, 2014.');
  });

  it('lists up to 5 splits newest first, with title, report, date and each party\'s side, each linked to the vote', async () => {
    const items = await build().drill!.load({ index: 6, label: 'MP and S' });
    expect(items.items).toEqual([
      { name: 'Budget (FiU25)', detail: 'Jun 25, 2014 · MP yes, S no', href: RIKSDAGEN_URLS.vote('V-2') },
      { name: 'Luftfart (TU17)', detail: 'Jun 17, 2014 · MP yes, S no', href: RIKSDAGEN_URLS.vote('V-4') },
      { name: 'Skola (UbU8)', detail: 'May 20, 2014 · MP yes, S no', href: RIKSDAGEN_URLS.vote('V-6') },
      { name: 'Krediter (FiU14)', detail: 'Apr 10, 2014 · MP yes, S no', href: RIKSDAGEN_URLS.vote('V-5') },
      { name: 'Miljöfrågor (MJU10)', detail: 'Mar 12, 2014 · MP yes, S no', href: RIKSDAGEN_URLS.vote('V-1') },
    ]);
  });

  it('gives a pair without splits in the session the empty state with the reason and its newest split in the records', async () => {
    const drill = build().drill!;
    expect(await drill.load({ index: 0, label: 'KD and M' })).toEqual({
      items: [],
      why: 'They voted the same way in all 479 votes of 2013/14. Their newest split in the records was on April 21, 2021 (FiU49).',
    });
    expect((await drill.load({ index: 3, label: 'C and L' })).why).toContain('February 26, 2025 (TU6)');
    // A pair with no row in the splits file: they did not both vote, and never split.
    expect(await drill.load({ index: 9, label: 'KD and SD' })).toEqual({
      items: [],
      why: 'The two parties did not both vote in 2013/14. They never took opposite sides in the records.',
    });
  });

  it('links "Open every vote where this pair split" to the prepared splits file', () => {
    expect(build().drill!.link).toEqual({ text: 'Open every vote where this pair split', href: COALITIONS_SOURCES.splits.path });
    expect(COALITIONS_SOURCES.splits.path).toBe('/cia-data/summaries/coalitions-splits.csv');
  });

  it('loads the splits file only when a bar is picked, once for every bar, and gives the panel its failed state and a retry', async () => {
    const load = vi.fn(loaded);
    const lazy = createCoalitionsView(load);
    const drill = build(ECHO, lazy, lazy.prepare!(TABLES)).drill!;
    expect(load).not.toHaveBeenCalled();
    await drill.load({ index: 0, label: 'KD and M' });
    await drill.load({ index: 6, label: 'MP and S' });
    expect(load).toHaveBeenCalledTimes(1);
    const failing = vi.fn((): Promise<LoadResult> => Promise.resolve({ ok: false, reason: 'HTTP 500', file: COALITIONS_SOURCES.splits.path }));
    const broken = createCoalitionsView(failing);
    const brokenDrill = build(ECHO, broken, broken.prepare!(TABLES)).drill!;
    await expect(brokenDrill.load({ index: 0, label: 'KD and M' })).rejects.toThrow(COALITIONS_SOURCES.splits.path);
    await expect(brokenDrill.load({ index: 0, label: 'KD and M' })).rejects.toThrow();
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it('keeps one decimal in the table, with votes agreed and votes shared', () => {
    const table = build().table!;
    expect(table.caption).toBe('Share of votes where both parties voted the same way, the 10 closest pairs');
    expect(table.columns).toEqual(['Pair of parties', 'Voted the same way', 'Votes agreed', 'Votes both took part in']);
    expect(table.rows[0]).toEqual(['KD and M', 84.5, 9115, 10790]);
    expect(table.rows[9]).toEqual(['KD and SD', 60.5, 4548, 7522]);
    expect(table.columnUnits).toEqual([null, 'percent', 'count', 'count']);
  });

  it('downloads the pairs file, whose date is the data date and the citation\'s, and names its sources and columns', () => {
    const paths = Object.values(view.sources).map((s) => s.path);
    expect(paths).toEqual([COALITIONS_SOURCES.pairs.path, COALITIONS_SOURCES.blocs.path]);
    expect(paths.every((p) => p.startsWith('/cia-data/summaries/'))).toBe(true);
    expect(dataDateFor(parseDataDates({ files: { 'coalitions-pairs.csv': { asOf: '2026-06-30' } } }), paths[0]!)).toBe('2026-06-30');
    const explainer = build().explainer;
    expect(explainer).toMatch(/^Share of votes where both parties voted the same way, all years together\. Top 10 of 28 pairs\./);
    expect(explainer).toContain('when the export was last refreshed');
    for (const column of ['aligned_votes', 'shared_votes']) expect(explainer).toContain(column);
  });

  it('gives the framework\'s failed state, never invented values, when the pairs file does not load', async () => {
    const container = await render(async () => ({ ok: false, reason: 'HTTP 500', file: COALITIONS_SOURCES.pairs.path }));
    expect(container.querySelector('[data-rm-part="status"]')?.textContent).toBe('The data could not be loaded. Try again.');
    expect(container.querySelector('[data-testid="dashboard-retry"]')).not.toBeNull();
    expect(container.querySelector('[data-rm-part="figures"]')).toBeNull();
  });

  it('gives the empty result when the files have no rows', () => {
    const none = view.prepare!({ pairs: [], blocs: [] });
    expect(view.periods(none, ENGLISH)).toEqual([]);
    expect(view.build(none, PERIOD, ENGLISH)).toEqual({ empty: true });
    expect(view.build(view.prepare!({}), PERIOD, ENGLISH)).toEqual({ empty: true });
    expect(coalitionsView.id).toBe('coalitions');
  });
});
