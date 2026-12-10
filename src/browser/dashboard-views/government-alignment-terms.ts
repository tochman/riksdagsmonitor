/**
 * @module DashboardViews/GovernmentAlignmentTerms
 * @description "How has each party's alignment changed term by term?"
 * (US-0106 U6, US5.1): the "More charts" view on the Government alignment
 * page, in its own framework section (ADR-002). One line per party across the
 * terms with full vote-by-vote records (2002–2006 to 2010–2014 in the
 * export), oldest first, each value the share of votes with the government to
 * one decimal; a term a party has no row for (SD before 2010) is a gap, never
 * 0. The parties follow the newest shown term's order, highest share first.
 * The later terms hold 9 to 49 counted votes, too few for a share to mean
 * much, so they are left out (settled at plan approval, open point 4). The
 * note says so, and names the government parties of each run of terms, since
 * the government changed between them (S alone until 2006, then M, C, L and
 * KD). The table lists each term's share, votes with the government and
 * votes counted per party.
 *
 * It reads the prepared `government-alignment-terms.csv`. The board's line
 * under the question is a fixed text in the page (`governmentAlignmentTerms.lead`).
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { DashboardView, EmptyResult, LoadedTables, ViewContext, ViewResult } from '../dashboard-framework/types.js';
import { singlePeriod } from './existing/common.js';
import { governmentList, rankByShare } from './government-alignment.js';
import { partyName, toPercent, viewKey } from './shared.js';
import { FULL_RECORDS_VOTES, SUMMARY_SOURCES, parseAlignmentTerms, type AlignmentTermRow } from './summaries.js';

const ID = 'government-alignment-terms';
const key = (name: string): string => viewKey(ID, name);

/** What the view reads: the full-record terms' rows, and those terms oldest first. */
export interface GovernmentAlignmentTermsData {
  readonly rows: readonly AlignmentTermRow[];
  readonly terms: readonly string[];
}

function prepare(tables: LoadedTables): GovernmentAlignmentTermsData {
  const rows = parseAlignmentTerms(tables.terms ?? []).filter((row) => row.fullRecords && row.counted > 0);
  return { rows, terms: [...new Set(rows.map((row) => row.term))].sort() };
}

const rowsIn = (data: GovernmentAlignmentTermsData, term: string): AlignmentTermRow[] => data.rows.filter((r) => r.term === term);

/** Every party: the newest term's order first, then any party not in that term, by code. */
function partiesOf(data: GovernmentAlignmentTermsData): string[] {
  const ordered = rankByShare(rowsIn(data, data.terms.at(-1)!)).map((r) => r.party);
  const others = [...new Set(data.rows.map((r) => r.party))].filter((p) => !ordered.includes(p)).sort();
  return [...ordered, ...others];
}

/** A party's share in a term, 0–100 to one decimal; `null` where it has no row. */
function shareIn(data: GovernmentAlignmentTermsData, party: string, term: string): number | null {
  const row = data.rows.find((r) => r.term === term && r.party === party);
  return row ? toPercent(row.withGovernment / row.counted) : null;
}

/** The years a run of terms covers: "2006–2014" for 2006–2010 and 2010–2014. */
const yearsOf = (first: string, last: string): string => `${first.slice(0, 4)}–${last.slice(-4)}`;

/** The government parties of each run of terms with the same government: "S alone in 2002–2006; M and C in 2006–2014". */
function governmentsOf(data: GovernmentAlignmentTermsData, context: ViewContext): string {
  const runs: { parties: string; codes: string; first: string; last: string; count: number }[] = [];
  for (const term of data.terms) {
    const rows = rowsIn(data, term);
    const codes = rows.filter((r) => r.inGovernment).map((r) => r.party).sort().join(' ');
    const run = runs.at(-1);
    if (run && run.codes === codes) {
      run.last = term;
    } else {
      runs.push({ parties: governmentList(rows, context.lang), codes, first: term, last: term, count: codes.split(' ').length });
    }
  }
  return runs.filter((run) => run.codes !== '').map((run) => context.text(key(run.count === 1 ? 'government.alone' : 'government.many'),
    { parties: run.parties, years: yearsOf(run.first, run.last) })).join('; ');
}

function build(data: GovernmentAlignmentTermsData, _periodId: string, context: ViewContext): ViewResult | EmptyResult {
  if (data.terms.length === 0) return { empty: true };
  const { text } = context;
  const first = data.terms[0]!;
  const last = data.terms.at(-1)!;
  const parties = partiesOf(data);
  const series = parties.map((party) => ({ label: partyName(party, text), data: data.terms.map((term) => shareIn(data, party, term)) }));
  const term = text('dashboardFramework.labels.term');
  return {
    finding: text(key('title')),
    figures: [],
    chart: { type: 'line', labels: [...data.terms], series, unit: 'percent', labelHeading: term },
    explainer: text(key('explainer'), { first, last, min: FULL_RECORDS_VOTES, governments: governmentsOf(data, context) }),
    table: {
      caption: text(key('table.caption'), { first, last }),
      columns: [term, text('dashboardFramework.labels.party'), text('dashboardFramework.labels.shareWithGovernment'),
        text('dashboardFramework.labels.votesWithGovernment'), text('dashboardFramework.labels.votesCounted')],
      rows: data.terms.flatMap((t) => parties.flatMap((party, i) => {
        const row = data.rows.find((r) => r.term === t && r.party === party);
        return row ? [[t, series[i]!.label, toPercent(row.withGovernment / row.counted), row.withGovernment, row.counted]] : [];
      })),
      columnUnits: [null, null, 'percent', 'count', 'count'],
    },
  };
}

/** The term-by-term view of the Government alignment page. */
export const governmentAlignmentTermsView: DashboardView<GovernmentAlignmentTermsData> = {
  id: ID,
  slug: 'government-alignment',
  sources: { terms: SUMMARY_SOURCES.governmentAlignmentTerms },
  prepare,
  periods: (data, context) => singlePeriod(data.terms.length > 0, context.text),
  build,
};
