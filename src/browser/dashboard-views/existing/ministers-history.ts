/**
 * @module DashboardViews/Existing/MinistersHistory
 * @description "How many bills has each ministry sent since 2015?" (US-0106
 * U11, US10.1, AC10.1.4): a "More charts" view on the Ministers page, in its
 * own framework section (ADR-002). One line per ministry, oldest year first,
 * under the name the ministry had then (the Ministry of Enterprise and
 * Innovation until 2022, for example), from `ministers-history.csv`, built
 * from the annual documents export's ministry rows. A year a ministry has no
 * count is a gap, never a zero. Ministries with the most bills over all
 * years come first. The ministry export starts in 2023, so this chart reads
 * the annual export, whose first full year is 2015 (open point 8).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { viewKey } from '../shared.js';
import { MINISTERS_SOURCES, parseMinistersHistory, type MinistryBills } from '../summaries/ministers.js';
import { singlePeriod } from './common.js';
import { ministryShort } from './ministers.js';

const ID = 'ministers-history';
const key = (name: string): string => viewKey(ID, name);

/** The bills of each ministry per year. */
export interface HistoryData {
  readonly history: readonly MinistryBills[];
}

/** Every year from the first to the last in the data. */
function yearsOf(history: readonly MinistryBills[]): number[] {
  const first = Math.min(...history.map((h) => h.year));
  const last = Math.max(...history.map((h) => h.year));
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/** The ministries, most bills over all years first, equal totals in name order. */
function ministriesOf(history: readonly MinistryBills[]): string[] {
  const totals = new Map<string, number>();
  for (const h of history) totals.set(h.ministry, (totals.get(h.ministry) ?? 0) + h.bills);
  return [...totals.keys()].sort((a, b) => totals.get(b)! - totals.get(a)! || a.localeCompare(b, 'sv'));
}

function build(data: HistoryData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { history } = data;
  if (history.length === 0) return { empty: true };
  const { text } = context;
  const years = yearsOf(history);
  const first = years[0]!;
  const last = years.at(-1)!;
  const counts = new Map(history.map((h) => [`${h.ministry}|${h.year}`, h.bills]));
  return {
    finding: text(key('title')),
    figures: [],
    chart: {
      type: 'line',
      labels: years.map(String),
      series: ministriesOf(history).map((ministry) => ({
        label: ministryShort(ministry, text),
        data: years.map((year) => counts.get(`${ministry}|${year}`) ?? null),
      })),
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.year'),
    },
    explainer: [text(key('explainer'), { first, last }), text(key('source'))].join(' '),
  };
}

/** The "bills per ministry since 2015" view of the Ministers page. */
export const ministersHistoryView: DashboardView<HistoryData> = {
  id: ID,
  slug: 'ministers',
  sources: { history: MINISTERS_SOURCES.history },
  prepare: (tables: LoadedTables) => ({ history: parseMinistersHistory(tables.history ?? []) }),
  periods: (data, context) => singlePeriod(data.history.length > 0, context.text),
  build,
};
