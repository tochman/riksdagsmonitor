/**
 * @module DashboardViews/Existing/ElectionCycle
 * @description The election-cycle dashboard's framework section (U5, US4.1):
 * the votes held in each year of the chosen term, from the election-cycle
 * comparison. A year belongs to the term it starts in. The finding names the
 * term's busiest year.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import { termFor } from '../../shared/analytics/periods.js';
import { periodLabel, termOf, termOptions } from '../../dashboard-framework/periods.js';
import type { DashboardView, EmptyResult, ViewContext, ViewResult } from '../../dashboard-framework/types.js';
import { cellNumber, cellText, ciaSource, rankDescending, show, viewKey } from '../shared.js';
import { prepareRows, type RowsData } from './common.js';

const ID = 'election-cycle';

interface YearVotes {
  readonly year: string;
  readonly votes: number;
  readonly term: string;
}

function years(data: RowsData): YearVotes[] {
  const out: YearVotes[] = [];
  for (const row of data.rows) {
    const year = cellText(row, 'year');
    const votes = cellNumber(row, 'total_ballots');
    const term = /^\d{4}$/.test(year) ? termFor(`${year}-01-01`)?.id : undefined;
    if (votes === null || !term) continue;
    out.push({ year, votes, term });
  }
  return out.sort((a, b) => a.year.localeCompare(b.year));
}

function build(data: RowsData, periodId: string, context: ViewContext): ViewResult | EmptyResult {
  const { text } = context;
  const term = termOf(periodId);
  const rows = years(data).filter((y) => y.term === term);
  if (rows.length === 0) return { empty: true };
  const busiest = rankDescending(rows, (y) => y.votes, (y) => y.year)[0]!;
  const total = rows.reduce((sum, y) => sum + y.votes, 0);
  return {
    finding: text(viewKey(ID, 'finding'), {
      year: busiest.year,
      count: show(context, busiest.votes, 'count'),
      period: periodLabel(periodId, text),
    }),
    figures: [
      { key: 'votes', label: text('dashboardFramework.figure.votesHeld'), value: total, unit: 'count' },
      { key: 'perYear', label: text('dashboardFramework.figure.perYear'), value: Math.round(total / rows.length), unit: 'count' },
    ],
    chart: {
      type: 'bar',
      labels: rows.map((y) => y.year),
      series: [{ label: text('dashboardFramework.labels.votesHeld'), data: rows.map((y) => y.votes) }],
      unit: 'count',
      labelHeading: text('dashboardFramework.labels.year'),
    },
    explainer: text(viewKey(ID, 'explainer'), { years: rows.length }),
  };
}

/** The election-cycle dashboard's "votes per year in the term" view. */
export const electionCycleView: DashboardView<RowsData> = {
  id: ID,
  sources: { rows: ciaSource('election-cycle/view_election_cycle_comparative_analysis_sample.csv') },
  prepare: prepareRows,
  periods: (data, { text }) => termOptions(years(data).map((y) => y.term), text),
  build,
};
