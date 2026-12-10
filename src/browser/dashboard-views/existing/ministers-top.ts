/**
 * @module DashboardViews/Existing/MinistersTop
 * @description "Which ministers have put the most bills to the Riksdag?"
 * (US-0106 U11, US10.1, AC10.1.4): a "More charts" view on the Ministers
 * page, in its own framework section (ADR-002). The current ministers with
 * the most government bills put to the Riksdag as a minister, in every post
 * they have held (open point 4), as value bars: the {@link TOP_MINISTERS}
 * with the most, and everyone tied with the last of them, so no minister
 * with the same count is cut off (open point 9). The Prime Minister is kept.
 * From `ministers-people.csv`; former ministers are left out.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { viewKey } from '../shared.js';
import { MINISTERS_SOURCES, parseMinistersPeople, type MinisterPost } from '../summaries/ministers.js';
import { singlePeriod } from './common.js';
import { byBillsThenName, currentMinisters, ministryLong } from './ministers.js';

const ID = 'ministers-top';
const key = (name: string): string => viewKey(ID, name);

/** The chart shows this many ministers, and anyone tied with the last. */
export const TOP_MINISTERS = 10;

/** A current minister's post with a bill count. */
type Counted = MinisterPost & { readonly bills: number };

/** The current ministers with a bill count, most bills first, and how many current ministers there are. */
export interface TopData {
  readonly ranked: readonly Counted[];
  readonly current: number;
}

/** The top {@link TOP_MINISTERS} and everyone tied with the last of them. */
export function topWithTies<P extends MinisterPost>(ranked: readonly P[]): P[] {
  const last = ranked[TOP_MINISTERS - 1];
  return last ? ranked.filter((p, i) => i < TOP_MINISTERS || p.bills === last.bills) : [...ranked];
}

function prepare(tables: LoadedTables): TopData {
  const current = currentMinisters(parseMinistersPeople(tables.people ?? []));
  return { ranked: current.filter((p): p is Counted => p.bills !== null).sort(byBillsThenName), current: current.length };
}

function noteOf(shown: number, data: TopData, context: ViewContext): string {
  const values = { shown, total: data.current };
  if (shown >= data.current) return context.text(key('noteAll'), values);
  return context.text(key(shown > TOP_MINISTERS ? 'noteTie' : 'note'), values);
}

function build(data: TopData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.ranked.length === 0) return { empty: true };
  const { text } = context;
  const shown = topWithTies(data.ranked);
  const labels = shown.map((p) => text(key('label'), { name: p.name, party: p.party }));
  const bills = text(key('bills'));
  return {
    finding: text(key('title')),
    figures: [],
    chart: {
      type: 'bar',
      horizontal: true,
      valuesBesideBars: true,
      labels,
      series: [{ label: bills, data: shown.map((p) => p.bills) }],
      unit: 'count',
      labelHeading: text(key('minister')),
    },
    explainer: [text(key('explainer')), noteOf(shown.length, data, context), text(key('source'))].join(' '),
    table: {
      caption: text(key('table.caption'), { shown: shown.length }),
      columns: [text(key('minister')), text('dashboardFramework.labels.ministry'), bills],
      rows: shown.map((p, i) => [labels[i]!, ministryLong(p.ministry, text), p.bills]),
      columnUnits: [null, null, 'count'],
    },
  };
}

/** The "ministers with the most bills" view of the Ministers page. */
export const ministersTopView: DashboardView<TopData> = {
  id: ID,
  slug: 'ministers',
  sources: { people: MINISTERS_SOURCES.people },
  prepare,
  periods: (data, context) => singlePeriod(data.ranked.length > 0, context.text),
  build,
};
