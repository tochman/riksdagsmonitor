/**
 * @module DashboardViews/Existing/ElectionCycleParties
 * @description "How does each party behave through the term?" (US-0106 U13,
 * US12.1, AC12.1.3): a "More charts" view on the Election cycle page, in its
 * own framework section (ADR-002). One line per party with its winning share
 * half-year by half-year, from `election-cycle-party-halves.csv`. The export
 * gives the share per quarter only, and only for this term, so each
 * half-year is the plain mean of its quarters; a half-year resting on one
 * quarter is marked, and a half-year a party has no value for is a gap,
 * never a zero. Unusual values (0 %) are shown as the export gives them.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { viewKey } from '../shared.js';
import { ELECTION_CYCLE_SOURCES, parsePartyHalvesSummary, type PartyHalf } from '../summaries/election-cycle.js';
import { singlePeriod } from './common.js';

const ID = 'election-cycle-parties';
const key = (name: string): string => viewKey(ID, name);

/** Each party's winning share per half-year. */
export interface PartiesData {
  readonly halves: readonly PartyHalf[];
}

/** The lookup key of a half-year: `2024|1`. */
const halfKey = (year: number, half: number): string => `${year}|${half}`;

/** A half-year in words, for the explainer: "the second half of 2023". */
function halfInWords(half: PartyHalf, text: ViewContext['text']): string {
  return text(key(half.half === 1 ? 'firstHalf' : 'secondHalf'), { year: half.year });
}

function build(data: PartiesData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.halves.length === 0) return { empty: true };
  const { text } = context;
  const ordered = [...data.halves].sort((a, b) => a.year - b.year || a.half - b.half);
  const halves = [...new Map(ordered.map((h) => [halfKey(h.year, h.half), h])).values()];
  const oneQuarter = new Set(data.halves.filter((h) => h.quarters < 2).map((h) => halfKey(h.year, h.half)));
  const parties = [...new Set(data.halves.map((h) => h.party))].sort((a, b) => a.localeCompare(b, 'sv'));
  const shares = new Map(data.halves.map((h) => [`${h.party}|${halfKey(h.year, h.half)}`, h.winShare]));
  return {
    finding: text(key('title')),
    figures: [],
    chart: {
      type: 'line',
      labels: halves.map((h) => text(key(oneQuarter.has(halfKey(h.year, h.half)) ? 'halfOneQuarter' : 'half'), { year: h.year, half: h.half })),
      series: parties.map((party) => ({ label: party, data: halves.map((h) => shares.get(`${party}|${halfKey(h.year, h.half)}`) ?? null) })),
      unit: 'percent',
      labelHeading: text(key('halfHeading')),
    },
    explainer: text(key('explainer'), { first: halfInWords(halves[0]!, text), last: halfInWords(halves.at(-1)!, text) }),
  };
}

/** The "parties through the term" view of the Election cycle page. */
export const electionCyclePartiesView: DashboardView<PartiesData> = {
  id: ID,
  slug: 'election-cycle',
  sources: { parties: ELECTION_CYCLE_SOURCES.parties },
  prepare: (tables: LoadedTables) => ({ halves: parsePartyHalvesSummary(tables.parties ?? []) }),
  periods: (data, context) => singlePeriod(data.halves.length > 0, context.text),
  build,
};
