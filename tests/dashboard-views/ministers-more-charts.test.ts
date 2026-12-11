/**
 * @file tests/dashboard-views/ministers-more-charts.test.ts
 * @description The two "More charts" kept on the Ministers page (US-0106
 * U11, US10.1, AC10.1.4), each its own framework view in its own section
 * (ADR-002): the government bills of each ministry year by year since 2015,
 * one line per ministry under the name it had then; and the current
 * ministers with the most bills put to the Riksdag as a minister, the ten
 * with the most and anyone tied at tenth place. Each is titled with the
 * board's question and is empty without data. Fixture tables are the
 * prepared files' rows; the counts are cut down from the real exports.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import type { DashboardView, ViewContext, ViewResult } from '../../src/browser/dashboard-framework/types.js';
import { ministersHistoryView } from '../../src/browser/dashboard-views/existing/ministers-history.js';
import { ministersTopView } from '../../src/browser/dashboard-views/existing/ministers-top.js';
import { MINISTERS_SOURCES } from '../../src/browser/dashboard-views/summaries/ministers.js';
import type { CSVRow } from '../../src/browser/shared/types.js';
import { englishText } from '../dashboard-framework/helpers.js';

const CONTEXT: ViewContext = { text: englishText(), lang: 'en' };

function rows(header: string, lines: readonly string[]): CSVRow[] {
  const columns = header.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [columns[i]!, cell])) as CSVRow);
}

function built<D>(view: DashboardView<D>, data: D): ViewResult {
  const period = view.periods(data, CONTEXT)[0];
  if (!period) throw new Error(`${view.id}: no period`);
  const result = view.build(data, period.id, CONTEXT);
  if (result.empty) throw new Error(`${view.id}: no data`);
  return result;
}

const history = rows('year,ministry,bills', [
  '2015,Finansdepartementet,71', '2015,Näringsdepartementet,19', '2016,Finansdepartementet,55',
  '2023,Klimat- och näringslivsdepartementet,14', '2025,Finansdepartementet,65', '2025,Klimat- och näringslivsdepartementet,17',
]);

const PEOPLE_HEADER = 'person_id,name,title,party,ministry,from,to,active,days,documents_last_year,bills,profile';
/** The real top of the current ministers, with Forssmed and Forssell tied at tenth, a former post and a former minister. */
const people = rows(PEOPLE_HEADER, [
  ['0222691314314', 'Ulf Kristersson', 'Statsminister', 'M', 'Statsrådsberedningen', 563],
  ['0899112324519', 'Elisabeth Svantesson', 'Finansminister', 'M', 'Finansdepartementet', 169],
  ['0512510717328', 'Ebba Busch', 'Energi- och näringsminister', 'KD', 'Klimat- och näringslivsdepartementet', 139],
  ['0897334717419', 'Gunnar Strömmer', 'Justitieminister', 'M', 'Justitiedepartementet', 137],
  ['0493288854424', 'Niklas Wykman', 'Finansmarknadsminister', 'M', 'Finansdepartementet', 89],
  ['023001325318', 'Lotta Edholm', 'Statsråd', 'L', 'Utbildningsdepartementet', 56],
  ['0542160909628', 'Andreas Carlson', 'Infrastruktur- och bostadsminister', 'KD', 'Landsbygds- och infrastrukturdepartementet', 42],
  ['0767167947420', 'Erik Slottner', 'Civilminister', 'KD', 'Finansdepartementet', 39],
  ['0168348837024', 'Peter Kullgren', 'Landsbygdsminister', 'KD', 'Landsbygds- och infrastrukturdepartementet', 32],
  ['0982795248728', 'Jakob Forssmed', 'Socialminister', 'KD', 'Socialdepartementet', 30],
  ['0126797549328', 'Johan Forssell', 'Migrationsminister', 'M', 'Justitiedepartementet', 30],
  ['0476336341120', 'Anna Tenje', 'Äldre- och socialförsäkringsminister', 'M', 'Socialdepartementet', 28],
].map(([id, name, title, party, ministry, bills]) => `${id},${name},${title},${party},${ministry},2025-09-09,2026-10-02,yes,355,10,${bills},yes`)
  .concat([
    '0982795248728,Jakob Forssmed,Socialminister,KD,Socialdepartementet,2024-09-10,2025-06-27,no,290,13,30,yes',
    '0796071663617,Acko Ankarberg Johansson,Statsråd,KD,Socialdepartementet,2024-09-10,2025-09-07,no,362,0,600,no',
  ]));

describe('ministersHistoryView — bills per ministry since 2015', () => {
  const data = ministersHistoryView.prepare!({ history });

  it('draws one line per ministry, oldest year first, under the names of the time, with a gap where a ministry has no count', () => {
    const result = built(ministersHistoryView, data);
    expect(result.chart).toMatchObject({ type: 'line', unit: 'count', labelHeading: 'Year' });
    expect(result.chart.labels).toEqual(['2015', '2016', '2017', '2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025']);
    expect(result.chart.series).toEqual([
      { label: 'Finance', data: [71, 55, null, null, null, null, null, null, null, null, 65] },
      { label: 'Climate and Enterprise', data: [null, null, null, null, null, null, null, null, 14, null, 17] },
      { label: 'Enterprise and Innovation', data: [19, null, null, null, null, null, null, null, null, null, null] },
    ]);
    // The framework tables every value of the chart.
    expect(result.table).toBeUndefined();
    expect(Object.values(ministersHistoryView.sources)).toEqual([MINISTERS_SOURCES.history]);
  });

  it('is titled with the board\'s question and names its export and column', () => {
    const result = built(ministersHistoryView, data);
    expect(result.finding).toBe('How many bills has each ministry sent since 2015?');
    expect(result.explainer).toBe('Government bills each ministry sent per year, 2015 to 2025, under the name the ministry had then. '
      + 'Source: the annual documents export (doc_count), ministry rows only.');
  });

  it('is empty without data', () => {
    const none = ministersHistoryView.prepare!({ history: [] });
    expect(ministersHistoryView.periods(none, CONTEXT)).toEqual([]);
    expect(ministersHistoryView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
  });
});

describe('ministersTopView — the ministers with the most bills', () => {
  const data = ministersTopView.prepare!({ people });

  it('draws the ten current ministers with the most bills as a minister, and the minister tied at tenth place, with a table', () => {
    const result = built(ministersTopView, data);
    expect(result.chart.labels).toEqual([
      'Ulf Kristersson (M)', 'Elisabeth Svantesson (M)', 'Ebba Busch (KD)', 'Gunnar Strömmer (M)', 'Niklas Wykman (M)',
      'Lotta Edholm (L)', 'Andreas Carlson (KD)', 'Erik Slottner (KD)', 'Peter Kullgren (KD)', 'Jakob Forssmed (KD)', 'Johan Forssell (M)',
    ]);
    expect(result.chart.series[0]?.data).toEqual([563, 169, 139, 137, 89, 56, 42, 39, 32, 30, 30]);
    expect(result.chart).toMatchObject({ type: 'bar', horizontal: true, valuesBesideBars: true, unit: 'count' });
    expect(result.table?.columns).toEqual(['Minister', 'Ministry', 'Government bills as a minister']);
    expect(result.table?.rows[0]).toEqual(['Ulf Kristersson (M)', 'Prime Minister’s Office', 563]);
    expect(result.table?.rows).toHaveLength(11);
    expect(Object.values(ministersTopView.sources)).toEqual([MINISTERS_SOURCES.people]);
  });

  it('is titled with the board\'s question and explains the count, the tie and its source', () => {
    const result = built(ministersTopView, data);
    expect(result.finding).toBe('Which ministers have put the most bills to the Riksdag?');
    expect(result.explainer).toBe('Government bills each current minister has put to the Riksdag as a minister, in every post they have held. '
      + 'The 11 with the most of 12 current ministers; ministers tied at tenth place are all shown. '
      + 'Source: the government role export (total_propositions).');
    const ten = ministersTopView.prepare!({ people: people.filter((row) => row.name !== 'Johan Forssell') });
    expect(built(ministersTopView, ten).chart.labels).toHaveLength(10);
  });

  it('is empty without data', () => {
    const none = ministersTopView.prepare!({ people: [] });
    expect(ministersTopView.periods(none, CONTEXT)).toEqual([]);
    expect(ministersTopView.build(none, 'all', CONTEXT)).toEqual({ empty: true });
  });
});
