/**
 * @module DashboardViews/GovernmentAlignment
 * @description The free Government alignment dashboard's main view (US-0106
 * U6, US5.1, AC5.1.1, AC5.1.2), as its refined board draws it: one bar per
 * party for session 2013/14, the newest session with full vote-by-vote
 * records, each the share of votes where the party voted with the government
 * parties. Highest share first, equal shares in party-code order; each bar is
 * labelled with the party's full name and code, with the whole percent beside
 * it. The table under the chart keeps one decimal.
 *
 * The finding is computed (settled at plan approval, open point 1): it
 * compares the opposition party that sided with the government most often
 * with the largest opposition party by seats, "In 2013/14 the Sweden
 * Democrats sided with the government more often than the Social Democrats
 * did", or names the one party when they are the same. The chart note names
 * the session and the government parties, largest first, from the data.
 *
 * It reads the prepared `government-alignment.csv`, which holds only the
 * chosen session; the session is chosen by rule at build time, so there is no
 * period to pick. A free board: no key figures, summary, comparison or
 * drill-down (FR3.1). The term-by-term chart is its own "More charts" view
 * (`government-alignment-terms.ts`). Earlier (U5) this view was "Votes with
 * the government", for the newest session or term, with a period picker and
 * three key figures.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { sessionOf, sessionOptions } from '../dashboard-framework/periods.js';
import type {
  DashboardView,
  EmptyResult,
  LoadedTables,
  PeriodOption,
  ViewContext,
  ViewResult,
} from '../dashboard-framework/types.js';
import { SOURCES, listText, partyFullName, partyName, rankDescending, show, toPercent, viewKey } from './shared.js';
import { SUMMARY_SOURCES, parseAlignmentSummary, type AlignmentSummaryRow } from './summaries.js';

const ID = 'government-alignment';
const key = (name: string): string => viewKey(ID, name);

/** What the view reads: the chosen session's parties. */
export interface GovernmentAlignmentData {
  /** The session the file holds; `null` without data. */
  readonly session: string | null;
  readonly parties: readonly AlignmentSummaryRow[];
}

/** A party's share of counted votes with the government, 0–1. */
const shareOf = (row: { withGovernment: number; counted: number }): number =>
  (row.counted > 0 ? row.withGovernment / row.counted : 0);

/** Parties by share, highest first; equal shares by party code. */
export function rankByShare<T extends { party: string; withGovernment: number; counted: number }>(rows: readonly T[]): T[] {
  return rankDescending<T>(rows, shareOf, (r) => r.party);
}

/** The government parties among `rows`, largest first by seats, equal seats by code, as one list. */
export function governmentList(rows: readonly { party: string; seats: number; inGovernment: boolean }[], lang: string): string {
  const government = rows.filter((r) => r.inGovernment);
  return listText(rankDescending(government, (r) => r.seats, (r) => r.party).map((r) => r.party), lang);
}

function prepare(tables: LoadedTables): GovernmentAlignmentData {
  const all = parseAlignmentSummary(tables.summary ?? []);
  const session = all[0]?.session ?? null;
  return { session, parties: all.filter((row) => row.session === session && row.counted > 0) };
}

function periods(data: GovernmentAlignmentData, { text }: ViewContext): PeriodOption[] {
  return data.session === null ? [] : sessionOptions([data.session], text);
}

/**
 * The finding: the opposition party most often with the government against
 * the largest opposition party, one party when they are the same, or the
 * dashboard's name without an opposition party.
 */
function findingOf(parties: readonly AlignmentSummaryRow[], session: string, context: ViewContext): string {
  const { text } = context;
  const opposition = parties.filter((p) => !p.inGovernment);
  if (opposition.length === 0) return text(key('title'));
  const top = rankByShare(opposition)[0]!;
  const largest = rankDescending(opposition, (p) => p.seats, (p) => p.party)[0]!;
  if (top.party === largest.party) return text(key('finding.most'), { session, party: partyFullName(top.party, text) });
  return text(key('finding.compare'), { session, top: partyFullName(top.party, text), largest: partyFullName(largest.party, text) });
}

function build(data: GovernmentAlignmentData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const session = sessionOf(periodId);
  if (data.session === null || session !== data.session || data.parties.length === 0) return { empty: true };
  const { text, lang } = context;
  const ranked = rankByShare(data.parties);
  const labels = ranked.map((p) => partyName(p.party, text));
  const votes = ranked[0]!.ballotsCounted;
  return {
    finding: findingOf(ranked, session, context),
    figures: [],
    chart: {
      type: 'bar',
      labels,
      series: [{ label: text(key('series'), { session }), data: ranked.map((p) => Math.round(shareOf(p) * 100)) }],
      unit: 'percent',
      horizontal: true,
      valuesBesideBars: true,
      labelHeading: text('dashboardFramework.labels.party'),
    },
    explainer: [
      text(key('note'), { session, parties: governmentList(ranked, lang) }),
      text(key('dataNote'), { session, votes: show(context, votes, 'count') }),
    ].join(' '),
    table: {
      caption: text(key('table.caption'), { session }),
      columns: [
        text('dashboardFramework.labels.party'),
        text('dashboardFramework.labels.shareWithGovernment'),
        text('dashboardFramework.labels.votesWithGovernment'),
        text('dashboardFramework.labels.votesCounted'),
      ],
      rows: ranked.map((p, i) => [labels[i]!, toPercent(shareOf(p)), p.withGovernment, p.counted]),
      columnUnits: [null, 'percent', 'count', 'count'],
    },
  };
}

/** The free Government alignment dashboard's main view. */
export const governmentAlignmentView: DashboardView<GovernmentAlignmentData> = {
  id: ID,
  sources: { summary: SUMMARY_SOURCES.governmentAlignment },
  fullSource: SOURCES.ballots,
  prepare,
  periods,
  build,
};
