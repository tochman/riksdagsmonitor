/**
 * @module DashboardViews/Existing/PartiesHistory
 * @description "How has each party done since 2002?" (US-0106 U8, US7.1,
 * AC7.1.3): a "More charts" view on the Parties page, in its own framework
 * section (ADR-002). One line per party with the share of votes it was on
 * the winning side of, year by year over the full years since 2002, from
 * `parties-performance.csv`; a year a party has no row for (the Sweden
 * Democrats before 2010) is a gap, never a zero. Shares keep one decimal.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { partyName, viewKey } from '../shared.js';
import { PARTIES_SOURCES, parsePartiesPerformance, type PartyPerformance } from '../summaries/parties.js';
import { oneDecimal, singlePeriod } from './common.js';

const ID = 'parties-history';

/** The board's series starts in 2002. */
export const FIRST_YEAR = 2002;

/** Every party's full years from 2002 with a winning share. */
export interface HistoryData {
  readonly years: readonly PartyPerformance[];
}

/** The years from the first to the last of `years`, every year included. */
export function yearSpan(years: readonly number[]): number[] {
  const first = Math.min(...years);
  const last = Math.max(...years);
  return Array.from({ length: last - first + 1 }, (_v, i) => first + i);
}

/** The parties among `rows`, in code order. */
export function partiesOf(rows: readonly { readonly party: string }[]): string[] {
  return [...new Set(rows.map((r) => r.party))].sort((a, b) => a.localeCompare(b, 'sv'));
}

function build(data: HistoryData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.years.length === 0) return { empty: true };
  const { text } = context;
  const labels = yearSpan(data.years.map((y) => y.year));
  const shares = new Map(data.years.map((y) => [`${y.party}|${y.year}`, y.winningShare!]));
  return {
    finding: text(viewKey(ID, 'title')),
    figures: [],
    chart: {
      type: 'line',
      labels: labels.map(String),
      series: partiesOf(data.years).map((party) => ({
        label: partyName(party, text),
        data: labels.map((year) => {
          const share = shares.get(`${party}|${year}`);
          return share === undefined ? null : oneDecimal(share);
        }),
      })),
      unit: 'percent',
      labelHeading: text('dashboardFramework.labels.year'),
    },
    explainer: text(viewKey(ID, 'explainer'), { first: labels[0]!, last: labels.at(-1)! }),
  };
}

/** The "since 2002" view of the Parties page. */
export const partiesHistoryView: DashboardView<HistoryData> = {
  id: ID,
  slug: 'parties',
  sources: { performance: PARTIES_SOURCES.performance },
  prepare: (tables: LoadedTables) => ({
    years: parsePartiesPerformance(tables.performance ?? []).filter((y) => y.year >= FIRST_YEAR && y.winningShare !== null),
  }),
  periods: (data, context) => singlePeriod(data.years.length > 0, context.text),
  build,
};
