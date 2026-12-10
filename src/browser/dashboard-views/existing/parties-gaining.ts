/**
 * @module DashboardViews/Existing/PartiesGaining
 * @description "Who is gaining ground?" (US-0106 U8, US7.1, AC7.1.3, open
 * point 5): a "More charts" view on the Parties page, in its own framework
 * section (ADR-002). One bar per party with the change in its share of votes
 * won over the last three years, from three years before the newest full
 * year to that year (2022 to 2025 in the data), in percentage points, the
 * largest gain first and equal changes in party-code order. It reads
 * `parties-performance.csv`; a party without a share in both years is left
 * out, never given a zero. Shares and changes keep one decimal.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { partyName, rankDescending, viewKey } from '../shared.js';
import { PARTIES_SOURCES, parsePartiesPerformance, type PartyPerformance } from '../summaries/parties.js';
import { oneDecimal, singlePeriod } from './common.js';

const ID = 'parties-gaining';
const key = (name: string): string => viewKey(ID, name);

/** "The last three years": the change from this many years before the newest full year. */
export const GAIN_YEARS = 3;

/** Every party's full years with a winning share. */
export interface GainingData {
  readonly years: readonly PartyPerformance[];
}

/** One party's share in both years and the change, unrounded. */
interface Gain {
  readonly party: string;
  readonly from: number;
  readonly to: number;
  readonly change: number;
}

function gainsOf(data: GainingData): { from: number; to: number; gains: Gain[] } | null {
  if (data.years.length === 0) return null;
  const to = Math.max(...data.years.map((y) => y.year));
  const from = to - GAIN_YEARS;
  const earlier = new Map(data.years.filter((y) => y.year === from).map((y) => [y.party, y.winningShare!]));
  const gains = data.years
    .filter((y) => y.year === to && earlier.has(y.party))
    .map((y) => ({ party: y.party, from: earlier.get(y.party)!, to: y.winningShare!, change: y.winningShare! - earlier.get(y.party)! }));
  return gains.length === 0 ? null : { from, to, gains: rankDescending(gains, (g) => oneDecimal(g.change), (g) => g.party) };
}

function build(data: GainingData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const result = gainsOf(data);
  if (!result) return { empty: true };
  const { text } = context;
  const { from, to, gains } = result;
  const labels = gains.map((g) => partyName(g.party, text));
  return {
    finding: text(key('title')),
    figures: [],
    chart: {
      type: 'bar',
      horizontal: true,
      valuesBesideBars: true,
      labels,
      series: [{ label: text(key('series'), { from, to }), data: gains.map((g) => oneDecimal(g.change)) }],
      unit: 'score',
      labelHeading: text('dashboardFramework.labels.party'),
    },
    explainer: text(key('explainer'), { from, to }),
    table: {
      caption: text(key('table.caption'), { from, to }),
      columns: [text('dashboardFramework.labels.party'), String(from), String(to), text(key('table.change'))],
      rows: gains.map((g, i) => [labels[i]!, oneDecimal(g.from), oneDecimal(g.to), oneDecimal(g.change)]),
      columnUnits: [null, 'percent', 'percent', 'score'],
    },
  };
}

/** The "gaining ground" view of the Parties page. */
export const partiesGainingView: DashboardView<GainingData> = {
  id: ID,
  slug: 'parties',
  sources: { performance: PARTIES_SOURCES.performance },
  prepare: (tables: LoadedTables) => ({
    years: parsePartiesPerformance(tables.performance ?? []).filter((y) => y.winningShare !== null),
  }),
  periods: (data, context) => singlePeriod(data.years.length > 0, context.text),
  build,
};
