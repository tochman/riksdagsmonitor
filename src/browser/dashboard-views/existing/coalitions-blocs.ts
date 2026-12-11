/**
 * @module DashboardViews/Existing/CoalitionsBlocs
 * @description "Which blocs hold together?" (US-0106 U9, US8.1, AC8.1.3,
 * open point 4): a "More charts" view on the Coalitions page, in its own
 * framework section (ADR-002). Two lines, per session oldest first, from
 * `coalitions-blocs.csv`: the average agreement between each pair of
 * government parties, and between each pair of opposition parties (pooled
 * pair comparisons on votes where both took a side), with the government on
 * each vote's date. A session with a one-party
 * government has no government value (2002/03 to 2005/06 in the data), a
 * gap, never a zero. The table names the parties of each side. Shares keep
 * one decimal.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { viewKey } from '../shared.js';
import { COALITIONS_SOURCES, parseCoalitionsBlocs, type BlocRow } from '../summaries/coalitions.js';
import { oneDecimal, singlePeriod } from './common.js';

const ID = 'coalitions-blocs';
const key = (name: string): string => viewKey(ID, name);

/** Every session's bloc rows. */
export interface BlocsData {
  readonly blocs: readonly BlocRow[];
}

function build(data: BlocsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.blocs.length === 0) return { empty: true };
  const { text } = context;
  const na = text('dashboardFramework.na.value');
  const sessions = [...new Set(data.blocs.map((b) => b.session))].sort();
  const row = (session: string, bloc: BlocRow['bloc']): BlocRow | undefined =>
    data.blocs.find((b) => b.session === session && b.bloc === bloc);
  const share = (b: BlocRow | undefined): number | null => (b === undefined || b.share === null ? null : oneDecimal(b.share));
  const series = (bloc: BlocRow['bloc']): (number | null)[] => sessions.map((s) => share(row(s, bloc)));
  return {
    finding: text(key('title')),
    figures: [],
    chart: {
      type: 'line',
      labels: sessions,
      series: [
        { label: text(key('government')), data: series('government') },
        { label: text(key('opposition')), data: series('opposition') },
      ],
      unit: 'percent',
      labelHeading: text(key('session')),
    },
    explainer: text(key('explainer'), { first: sessions[0]!, last: sessions.at(-1)! }),
    table: {
      caption: text(key('table.caption')),
      columns: [text(key('session')), text(key('table.government')), text(key('government')), text(key('table.opposition')), text(key('opposition'))],
      rows: sessions.map((s) => {
        const government = row(s, 'government');
        const opposition = row(s, 'opposition');
        return [
          s,
          share(government) ?? na, government ? government.parties.join(', ') : na,
          share(opposition) ?? na, opposition ? opposition.parties.join(', ') : na,
        ];
      }),
      columnUnits: [null, 'percent', null, 'percent', null],
    },
  };
}

/** The "blocs" view of the Coalitions page. */
export const coalitionsBlocsView: DashboardView<BlocsData> = {
  id: ID,
  slug: 'coalitions',
  sources: { blocs: COALITIONS_SOURCES.blocs },
  prepare: (tables: LoadedTables) => ({ blocs: parseCoalitionsBlocs(tables.blocs ?? []) }),
  periods: (data, context) => singlePeriod(data.blocs.length > 0, context.text),
  build,
};
