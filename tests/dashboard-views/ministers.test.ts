/**
 * @file tests/dashboard-views/ministers.test.ts
 * @description The Ministers main view (US-0106 U11, US10.1, AC10.1.1,
 * AC10.1.2, AC10.1.5), built as its refined board draws it: a year picker
 * with the full years and no comparison bar, one bar per ministry with the
 * government bills it sent to the Riksdag that year, the "In short" summary,
 * the finding and four key figures built from the numbers, and a drill-down
 * to the ministers who held office in the ministry that year, each linked to
 * their profile. The bills are the real 2025 figures; the 2024 rows and the
 * ministers' posts are cut down from the real exports.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { dataDateFor, parseDataDates } from '../../src/browser/dashboard-framework/data-dates.js';
import { renderDashboard } from '../../src/browser/dashboard-framework/render.js';
import type { LoadResult, LoadedTables, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { createMinistersView, ministersView } from '../../src/browser/dashboard-views/existing/ministers.js';
import { MINISTERS_SOURCES } from '../../src/browser/dashboard-views/summaries/ministers.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { echoText, englishText } from '../dashboard-framework/helpers.js';

const ENGLISH: ViewContext = { text: englishText(), lang: 'en' };
const ECHO: ViewContext = { text: echoText, lang: 'en' };

/** CSV rows the way the loader gives them: every cell a string. */
function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

/** The real 2025 bills (out of order on purpose) and a cut-down 2024. */
const BILLS = rows('year,ministry,bills,share', [
  '2025,Justitiedepartementet,45,20.8333',
  '2025,Finansdepartementet,65,30.0926',
  '2025,Socialdepartementet,27,12.5',
  '2025,Landsbygds- och infrastrukturdepartementet,22,10.1852',
  '2025,Klimat- och näringslivsdepartementet,17,7.8704',
  '2025,Utbildningsdepartementet,10,4.6296',
  '2025,Försvarsdepartementet,10,4.6296',
  '2025,Utrikesdepartementet,8,3.7037',
  '2025,Kulturdepartementet,5,2.3148',
  '2025,Arbetsmarknadsdepartementet,4,1.8519',
  '2025,Statsrådsberedningen,3,1.3889',
  '2024,Finansdepartementet,54,29.5082',
  '2024,Justitiedepartementet,42,22.9508',
  '2024,Statsrådsberedningen,36,19.6721',
  '2024,Socialdepartementet,19,10.3825',
  '2024,Klimat- och näringslivsdepartementet,16,8.7432',
  '2024,Landsbygds- och infrastrukturdepartementet,16,8.7432',
]);

const PEOPLE_HEADER = 'person_id,name,title,party,ministry,from,to,active,days,documents_last_year,bills,profile';
const PEOPLE = rows(PEOPLE_HEADER, [
  '0222691314314,Ulf Kristersson,Statsminister,M,Statsrådsberedningen,2022-10-18,2026-10-02,yes,1412,185,563,yes',
  '0476336341120,Anna Tenje,Äldre- och socialförsäkringsminister,M,Socialdepartementet,2025-09-09,2026-10-02,yes,355,15,28,yes',
  '0476336341120,Anna Tenje,Statsråd,M,Socialdepartementet,2024-09-10,2025-06-27,no,290,15,28,yes',
  '0476336341120,Anna Tenje,Statsråd,M,Socialdepartementet,2022-10-18,2024-09-10,no,693,15,28,yes',
  '0781623040415,Camilla Waltersson Grönvall,Socialtjänstminister,M,Socialdepartementet,2025-09-09,2026-10-02,yes,355,8,17,yes',
  '0796071663617,Acko Ankarberg Johansson,Statsråd,KD,Socialdepartementet,2024-09-10,2025-09-07,no,362,0,20,no',
  '0897334717419,Gunnar Strömmer,Justitieminister,M,Justitiedepartementet,2025-09-09,2026-10-02,yes,355,60,137,yes',
  '0899112324519,Elisabeth Svantesson,Finansminister,M,Finansdepartementet,2024-09-10,2026-10-02,yes,719,52,169,yes',
  '0973566938927,Elisabet Lann,Sjukvårdsminister,KD,Socialdepartementet,2025-09-09,2026-10-02,yes,355,6,6,yes',
  '0982795248728,Jakob Forssmed,Socialminister,KD,Socialdepartementet,2025-09-09,2026-10-02,yes,355,13,30,yes',
  '0100000000099,Test Utan Sida,Migrationsminister,M,Justitiedepartementet,2025-09-09,2026-10-02,yes,355,1,5,no',
]);

const TABLES: LoadedTables = { bills: BILLS, people: PEOPLE };
const dates = async () => parseDataDates({ files: { 'ministers-people.csv': { asOf: '2026-08-30' }, 'ministers-bills.csv': { asOf: '2025-12-31' } } });
const view = createMinistersView(dates);
const data = view.prepare!(TABLES);

function build(period = '2025', context: ViewContext = ENGLISH, on = view, from = data): ViewResult {
  const result = on.build(from, period, context);
  if (result.empty) throw new Error(`no data for ${period}`);
  return result;
}

function render(load: () => Promise<LoadResult>): Promise<HTMLElement> {
  vi.stubGlobal('Chart', undefined);
  const container = document.createElement('section');
  container.innerHTML = '<h2 data-rm-part="heading">Ministers</h2>';
  document.body.append(container);
  return renderDashboard(view, container, {
    text: ENGLISH.text,
    lang: 'en',
    load,
    loadDates: dates,
    location: { href: 'https://riksdagsmonitor.com/dashboards/ministers.html', search: '' },
    history: { replaceState: vi.fn() },
  }).then(() => container);
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('ministersView — the Ministers dashboard', () => {
  it('offers the full years newest first under "Year", shows the newest, and has no comparison bar', () => {
    const options = view.periods(data, ENGLISH);
    expect(options.map((o) => o.id)).toEqual(['2025', '2024']);
    expect(view.defaultPeriod?.(options)).toBe('2025');
    expect(view.periodLabel).toBe('dashboardFramework.labels.year');
    expect(build().comparison).toBeUndefined();
  });

  it('draws one bar per ministry, most bills first and equal counts in name order, with short names and the count beside each bar', () => {
    const { chart } = build();
    expect(chart.labels).toEqual([
      'Finance', 'Justice', 'Health and Social Affairs', 'Rural Affairs and Infrastructure', 'Climate and Enterprise',
      'Defence', 'Education and Research', 'Foreign Affairs', 'Culture', 'Employment', 'Prime Minister’s Office',
    ]);
    expect(chart.series).toEqual([{ label: '2025', data: [65, 45, 27, 22, 17, 10, 10, 8, 5, 4, 3] }]);
    expect(chart).toMatchObject({ type: 'bar', horizontal: true, valuesBesideBars: true, unit: 'count', labelHeading: 'Ministry' });
    expect(build('2024').chart.series[0]?.data).toEqual([54, 42, 36, 19, 16, 16]);
  });

  it('writes the "In short" summary from the numbers: the busiest ministry, the share of the top two, and how to pick', () => {
    expect(build().summary).toBe([
      'The Ministry of Finance sent the most bills to the Riksdag in 2025, 65 of 216, ahead of Justice with 45.',
      'Together they sent half of all government bills.',
      'Pick a ministry to see its ministers and their bills.',
    ].join(' '));
    expect(build('2024').summary).toBe([
      'The Ministry of Finance sent the most bills to the Riksdag in 2024, 54 of 183, ahead of Justice with 42.',
      'Together they sent 52% of all government bills.',
      'Pick a ministry to see its ministers and their bills.',
    ].join(' '));
  });

  it('builds the finding from the numbers', () => {
    expect(build().finding).toBe('Finance and Justice sent half of the government’s bills in 2025');
    expect(build('2024').finding).toBe('Finance and Justice sent 52% of the government’s bills in 2024');
  });

  it('gives the 4 key figures of the board with their values and labels', () => {
    const { figures } = build();
    expect(figures.map((f) => [f.key, f.value, f.unit])).toEqual([
      ['total', 216, 'count'], ['top', 65, 'count'], ['second', 45, 'count'], ['ministers', 8, 'count'],
    ]);
    expect(figures.map((f) => f.label)).toEqual([
      'Government bills sent to the Riksdag in 2025',
      'Bills from the Ministry of Finance, the most of any ministry',
      'Bills from the Ministry of Justice, second',
      'Ministers in the government',
    ]);
    expect(figures.find((f) => f.key === 'ministers')?.previous).toBeNull();
  });

  it('opens the ministers of a ministry in the newest year, most bills first, each linked to their profile, with the drill-down\'s own date', async () => {
    const drill = build().drill!;
    expect(drill.title).toBe('ministers and their bills');
    expect(drill.what).toBe('the ministers');
    const items = await drill.load({ index: 2, label: 'Health and Social Affairs' });
    expect(items.more).toBe('Ministers in this ministry in 2025, and the bills each has put to the Riksdag as a minister, in any ministry. Data as of August 30, 2026.');
    expect(items.items).toEqual([
      { name: 'Jakob Forssmed, Minister for Social Affairs (KD)', detail: '30 bills as a minister · in this post since Sep 9, 2025', href: '../profiles/ministers/0982795248728.html' },
      { name: 'Anna Tenje, Minister for Elderly Affairs and Social Insurance (M)', detail: '28 bills as a minister · in this post since Sep 9, 2025', href: '../profiles/ministers/0476336341120.html' },
      { name: 'Camilla Waltersson Grönvall, Minister for Social Services (M)', detail: '17 bills as a minister · in this post since Sep 9, 2025', href: '../profiles/ministers/0781623040415.html' },
      { name: 'Elisabet Lann, Minister for Health Care (KD)', detail: '6 bills as a minister · in this post since Sep 9, 2025', href: '../profiles/ministers/0973566938927.html' },
    ]);
  });

  it('lists for an earlier year the ministers who held office in the ministry during it, a former minister without a profile as plain text', async () => {
    const items = await build('2024').drill!.load({ index: 3, label: 'Health and Social Affairs' });
    expect(items.more).toContain('in 2024');
    expect(items.items).toEqual([
      { name: 'Anna Tenje, Minister (M)', detail: '28 bills as a minister · in this post since Sep 10, 2024', href: '../profiles/ministers/0476336341120.html' },
      { name: 'Acko Ankarberg Johansson, Minister (KD)', detail: '20 bills as a minister · in this post since Sep 10, 2024' },
    ]);
  });

  it('shows a current minister without a profile page as plain text, never a broken link (FR6.5)', async () => {
    const items = await build().drill!.load({ index: 1, label: 'Justice' });
    expect(items.items.map((item) => [item.name, item.href])).toEqual([
      ['Gunnar Strömmer, Minister for Justice (M)', '../profiles/ministers/0897334717419.html'],
      ['Test Utan Sida, Minister for Migration (M)', undefined],
    ]);
  });

  it('links "Open every minister in this ministry" to the prepared ministers file', () => {
    expect(build().drill!.link).toEqual({ text: 'Open every minister in this ministry', href: MINISTERS_SOURCES.people.path });
  });

  it('loads the drill-down\'s date once, when a bar is picked; gives the empty state with the reason, and leaves the date out when it does not load', async () => {
    const loadDates = vi.fn(dates);
    const lazy = createMinistersView(loadDates);
    const drill = build('2025', ECHO, lazy, lazy.prepare!(TABLES)).drill!;
    expect(loadDates).not.toHaveBeenCalled();
    await drill.load({ index: 0, label: 'Finance' });
    expect(await drill.load({ index: 5, label: 'Defence' })).toEqual({ items: [], why: 'dashboardViews.ministers.drill.none year=2025' });
    expect(loadDates).toHaveBeenCalledTimes(1);
    const failing = vi.fn(() => Promise.reject(new Error('HTTP 500')));
    const undated = createMinistersView(failing);
    const undatedDrill = build('2025', ENGLISH, undated, undated.prepare!(TABLES)).drill!;
    const items = await undatedDrill.load({ index: 0, label: 'Finance' });
    expect(items.more).toBe('Ministers in this ministry in 2025, and the bills each has put to the Riksdag as a minister, in any ministry.');
    expect(items.items.map((item) => item.name)).toEqual(['Elisabeth Svantesson, Minister for Finance (M)']);
    await undatedDrill.load({ index: 0, label: 'Finance' });
    expect(failing, 'a failed load is tried again on the next pick').toHaveBeenCalledTimes(2);
  });

  it('reads the prepared files only, downloads the bills file whose date is the data date, and names the export and column of each figure', () => {
    const paths = Object.values(view.sources).map((s) => s.path);
    expect(paths).toEqual([MINISTERS_SOURCES.bills.path, MINISTERS_SOURCES.people.path]);
    expect(paths.every((p) => p.startsWith('/cia-data/summaries/'))).toBe(true);
    expect(view.slug).toBe('ministers');
    expect(dataDateFor(parseDataDates({ files: { 'ministers-bills.csv': { asOf: '2025-12-31' } } }), paths[0]!)).toBe('2025-12-31');
    const { explainer, table } = build();
    expect(explainer).toMatch(/^Government bills \(propositions\) each ministry sent to the Riksdag in 2025\./);
    for (const named of ['propositions', 'total_propositions', 'ministry productivity export', 'government role export']) expect(explainer).toContain(named);
    expect(table?.columns).toEqual(['Ministry', 'Government bills', 'Share of the year’s bills']);
    expect(table?.rows[0]).toEqual(['Finance', 65, 30.1]);
    expect(table?.rows).toHaveLength(11);
    expect(table?.columnUnits).toEqual([null, 'count', 'percent']);
  });

  it('gives the framework\'s failed state, never invented values, when the bills file does not load', async () => {
    const container = await render(async () => ({ ok: false, reason: 'HTTP 500', file: MINISTERS_SOURCES.bills.path }));
    expect(container.querySelector('[data-rm-part="status"]')?.textContent).toBe('The data could not be loaded. Try again.');
    expect(container.querySelector('[data-testid="dashboard-retry"]')).not.toBeNull();
    expect(container.querySelector('[data-rm-part="figures"]')).toBeNull();
  });

  it('gives the empty result for a year with no data and when the files have no rows', () => {
    expect(view.build(data, '1999', ENGLISH)).toEqual({ empty: true });
    const none = view.prepare!({ bills: [], people: [] });
    expect(view.periods(none, ENGLISH)).toEqual([]);
    expect(view.build(none, '2025', ENGLISH)).toEqual({ empty: true });
    expect(ministersView.id).toBe('ministers');
  });
});
